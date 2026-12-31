import { useEffect, useRef, useState } from 'react';
import { computeWeaponDamage, type TestDie, type WeaponAttackInfo } from '@/utils/weapons';
import { Dice6 } from 'lucide-react';
import anime from 'animejs';
import HoloDie from '@/components/HoloDie';
import { INSANITY_DIE_FONT } from '@/utils/dice';
import { PROFILES, type AbilityRank } from '@/data/profiles';
import { TEST_REELS, planReel, reelEnd, reelFace, reelPosition } from '@/utils/reelRoll';
import type { ResultadoTeste } from '@/utils/cena';
import { esperaFerver } from '@/utils/sangue';
import type { DadoAlvo, TesteNaMesa } from '@/components/PecasPoder';
import { COR_ENERGIA } from '@/components/CartaEnergia';
import { DADOS_DO_GOLPE, igualarMaior, noMaximo } from '@/utils/energia';
import { COR_CONHECIMENTO } from '@/components/CartaConhecimento';
import { COR_MORTE } from '@/components/CartaMorte';
import DadoCarta, { useRolagem } from '@/components/DadoCarta';
import './rollReel.css';
import './poderes.css';
import { adjustDieResult, canProntidaoReroll, prontidaoAllowsMultiple, PRONTIDAO_COST } from '@/utils/profiles';

interface DiceResult {
  formula: string;
  total: number;
  rolls: number[];
  timestamp: string;
}

interface SkillRollRequest {
  id: number;
  periciaName: string;
  attributeLabel: string;
  trainingLabel: string;
  attributeValue: number;
  trainingDie: number;
  /** Precognição: o valor do dado de atributo, já visto antes do teste. */
  previsto?: number;
  /** O que o segundo dado é, quando não é a perícia (Sensitivo). */
  segundoDado?: string;
  modifier?: number;
  weaponName?: string;
  criticalThreshold?: number;
  // Arma do teste: o dano sai dos dados do próprio teste (RA + bônus)
  weaponAttack?: WeaponAttackInfo;
  forceInterference?: 20 | 1;
  /** Perdeu o jokenpô do Afortunado: o maior dado cai para o valor do menor. */
  azar?: boolean;
  // Dados extras escolhidos ao rolar a perícia (d4–d12), somados ao teste
  bonusDiceSides?: number[];
  // Dado de Pavor ativo: rola junto e anula os dados com valor menor que o dele
  pavorDie?: number | null;
}

interface DamageRollRequest {
  id: number;
  weaponName: string;
  diceCount: number;
  diceType: number;
  modifier: number;
}

interface BonusDie {
  id: number;
  sides: number;
  value: number;
  /** Ímpeto controlado aprimorado: soma na RA, não no total. */
  naRa?: boolean;
}


// Ferramentas do perfil psicológico usadas no resultado de um teste
export interface DiceProfileTools {
  executor?: {
    failAmount: number; // espaços preenchidos ao marcar a falha
    onFail: () => void;
    impeto: number;
    // Ímpeto controlado: dados bônus comprados depois da rolagem (null = sem a habilidade)
    postRollDice: Array<{ cost: number; sides: number }> | null;
    /** Ímpeto controlado aprimorado: o dado pode somar na RA. */
    podeSomarNaRa: boolean;
    onSpendImpeto: (cost: number) => boolean;
  };
  analista?: {
    markers: number;
    /** Pontos que cada marcador muda neste teste (2 com Análise instintiva aprimorada). */
    passo: (testeId: number) => 1 | 2;
    onSpendMarker: (testeId: number) => boolean;
  };
  vigilante?: {
    rank: AbilityRank;
    canPay: boolean;
    /** Já usada nesta rodada. */
    usada: boolean;
    onNovaRodada: () => void;
    onPay: () => boolean;
  };
}

/** Pedido de uma carta para trocar um dado do teste pelo dela (Espreitar a presa, Potencial aprimorado). */
export interface TrocaDeDado {
  id: number;
  /** `previsto` (Precognição) e `azar` (Afortunado) não vêm de uma troca: já entram no teste. */
  origem: 'presa' | 'guardado' | 'numero' | 'previsto' | 'azar';
  alvo: DadoAlvo;
  valor: number;
  faces: number;
}

interface DiceRollerProps {
  /** Sangue fervente: dado no valor máximo ferve, e o jogador rola de novo. */
  fervendo?: boolean;
  /** Golpe de sorte: dois dados no máximo são um crítico. */
  golpeDeSorte?: boolean;
  trocaDeDado?: TrocaDeDado | null;
  /** O teste na tela que ainda aceita troca de dado; null enquanto rola e depois do dano. */
  onTesteNaMesa?: (teste: TesteNaMesa | null) => void;
  /** Dados do teste parado na tela; avisa de novo se um deles mudar (rerrolagem, dado extra, Pavor abraçado). */
  onTestResult?: (resultado: ResultadoTeste) => void;
  profileTools?: DiceProfileTools;
  // Vencendo o Pavor: o Dado de Pavor tirou 1 e o efeito de medo termina
  onPavorOvercome?: () => void;
  // Abraçando o Pavor: tenta gastar 5 de Determinação; retorna se conseguiu
  onEmbracePavor?: () => boolean;
  canEmbracePavor?: boolean;
  rollRequest: SkillRollRequest | null;
  damageRollRequest: DamageRollRequest | null;
}

// Risco diagonal sobre um dado anulado pelo Pavor
function AnnulSlash() {
  return (
    <span className="pointer-events-none absolute inset-0 flex items-center justify-center z-10">
      {/* A rotação fica no invólucro para a animação (scaleX) não sobrescrevê-la */}
      <span className="block w-[130%] -rotate-45">
        <span
          className="annul-slash block h-[2px] w-full bg-red-600 shadow-[0_0_8px_rgba(220,38,38,0.9)] origin-left"
          style={{ transform: 'scaleX(0)' }}
        />
      </span>
    </span>
  );
}

export default function DiceRoller({
  rollRequest,
  damageRollRequest,
  onPavorOvercome,
  onEmbracePavor,
  canEmbracePavor = false,
  profileTools,
  fervendo = false,
  golpeDeSorte = false,
  trocaDeDado,
  onTesteNaMesa,
  onTestResult,
}: DiceRollerProps) {
  const executorTools = profileTools?.executor;
  const analysisTools = profileTools?.analista;
  const prontidaoTools = profileTools?.vigilante;
  // Executor: teste atual já marcado como falha (preenche ímpeto uma vez por teste)
  const [failMarkedRollId, setFailMarkedRollId] = useState<number | null>(null);
  // Vigilante: off → armed (escolha o dado; cobra 2 PD no primeiro) → paid (Aprimorado: mais dados)
  const [prontidao, setProntidao] = useState<'off' | 'armed' | 'paid'>('off');
  const [prontidaoUsed, setProntidaoUsed] = useState<DadoAlvo[]>([]);
  const [prontidaoHint, setProntidaoHint] = useState<string | null>(null);
  const [isRolling, setIsRolling] = useState(false);
  // teste cujos dados já pararam (os da tela são mesmo dele)
  const [settledRollId, setSettledRollId] = useState<number | null>(null);
  // um resultado de cada vez: o dado de atributo trava antes do de perícia
  const [lockedAttribute, setLockedAttribute] = useState(false);
  // o de perícia também travou: falta só o silêncio antes do resultado bater
  const [lockedTraining, setLockedTraining] = useState(false);
  // muda quando o resultado bate (clarão no painel)
  const [impact, setImpact] = useState(0);
  const diceShakeRef = useRef<HTMLDivElement>(null);
  const [history, setHistory] = useState<DiceResult[]>([]);
  const [criticalHistory, setCriticalHistory] = useState<Array<{ value: number; timestamp: string }>>([]);
  const [displayRolls, setDisplayRolls] = useState<number[]>([]);
  const [displayMessage, setDisplayMessage] = useState<string | null>(null);
  const [displayFlash, setDisplayFlash] = useState<'critical' | 'fail' | null>(null);
  const [showCriticalModal, setShowCriticalModal] = useState(false);
  const [criticalInterferencePhase, setCriticalInterferencePhase] = useState<'none' | 'interference'>('none');
  const [numDice, setNumDice] = useState(2);
  const [diceType, setDiceType] = useState(12);
  const lastProcessedRollIdRef = useRef<number | null>(null);
  const [displayMode, setDisplayMode] = useState<'skill' | 'custom'>('skill');
  const [customFormula, setCustomFormula] = useState('');
  const [displaySubtitle, setDisplaySubtitle] = useState<string | null>(null);
  const [displayModifier, setDisplayModifier] = useState(0);
  const [isReRolling, setIsReRolling] = useState<'attribute' | 'training' | null>(null);
  const [isCritical, setIsCritical] = useState(false);
  const [disasterPhase, setDisasterPhase] = useState<'none' | 'building' | 'collapse'>('none');
  // Valor do Dado de Pavor no teste atual (null = sem pavor)
  const [pavorValue, setPavorValue] = useState<number | null>(null);
  const pavorValueRef = useRef<number | null>(null);
  pavorValueRef.current = pavorValue;
  // Abraçando o Pavor: no teste atual, o Dado de Pavor vira dado bônus (não anula, soma)
  const [pavorEmbraced, setPavorEmbraced] = useState(false);
  const pavorEmbracedRef = useRef(false);
  pavorEmbracedRef.current = pavorEmbraced;
  // Confirmação antes de gastar Determinação para abraçar o pavor
  const [confirmingEmbrace, setConfirmingEmbrace] = useState(false);
  const pavorOvercome = pavorValue === 1;
  const [lastAttackWeapon, setLastAttackWeapon] = useState<SkillRollRequest | null>(null);
  // Dados extras do teste atual (escolhidos no menu da perícia)
  const [bonusDice, setBonusDice] = useState<BonusDie[]>([]);
  const bonusDiceRef = useRef<BonusDie[]>([]);
  bonusDiceRef.current = bonusDice;
  // Sangue fervente: o que o jogador já rolou para cada dado que pode ferver (lista vazia = ainda nada).
  // Só soma no total: RA, RB, explosivo e esconderijo olham para os dados originais.
  const [fervura, setFervura] = useState<Record<string, number[]>>({});
  const fervuraRef = useRef(fervura);
  // Dados do explosivo que podem ferver (só com a fervura ativa), cada um com tudo o que já saiu
  const [explosao, setExplosao] = useState<Array<{ faces: number; valores: number[] }>>([]);
  const rolagemFervura = useRolagem();
  const [fervendoAgora, setFervendoAgora] = useState<string | null>(null);
  // Os dados que uma carta substituiu neste teste
  const [trocas, setTrocas] = useState<Partial<Record<'attribute' | 'training', TrocaDeDado>>>({});
  const trocasRef = useRef(trocas);
  // Afortunado: o teste em que o azar já cobrou e os dados que ele igualou (não fazem crítico)
  const [azarCobrado, setAzarCobrado] = useState<number | null>(null);
  const [igualados, setIgualados] = useState<DadoAlvo[]>([]);
  // Golpe de sorte: o crítico veio dos dados, não do presságio
  const [porSorte, setPorSorte] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const disasterLoopRef = useRef<anime.AnimeInstance | null>(null);

  const diceTypes = [4, 6, 8, 10, 12, 20];
  const maxDice = 10;
  const lastProcessedDamageRollIdRef = useRef<number | null>(null);
  const criticalTimeoutsRef = useRef<NodeJS.Timeout[]>([]);
  const lastCriticalDiceRef = useRef<number>(20);
  const lastCriticalThresholdRef = useRef<number>(20);

  // O valor do atributo já é o número de faces do dado (d4-d20).
  const getAttributeRollConfig = (attributeDie: number) => ({
    animationDie: attributeDie,
    formula: `1d${attributeDie}`,
  });

  const rollFace = (sides: number) => Math.floor(Math.random() * sides) + 1;
  const rollAttributeValue = (attributeDie: number) => Math.floor(Math.random() * attributeDie) + 1;

  // Pavor: um dado com valor menor que o do Dado de Pavor é anulado (vale 0)
  // Pavor que anula no momento (nenhum se o pavor foi abraçado)
  const annullingPavor = () => (pavorEmbracedRef.current ? null : pavorValueRef.current);
  const isAnnulled = (value: number, pavor: number | null = annullingPavor()) => pavor !== null && value < pavor;
  const effectiveValue = (value: number, pavor: number | null = annullingPavor()) => (isAnnulled(value, pavor) ? 0 : value);
  // Valor somado pelo Dado de Pavor abraçado
  const embracedPavorBonus = () => (pavorEmbracedRef.current ? pavorValueRef.current ?? 0 : 0);

  /** Faces do dado do teste, contando a troca por um dado de carta. */
  const facesDe = (kind: 'attribute' | 'training') =>
    trocasRef.current[kind]?.faces ?? (kind === 'attribute' ? rollRequest!.attributeValue : rollRequest!.trainingDie);

  /** Zera a fervura de um dado; chame sempre que o valor dele mudar. */
  const reiniciarFervura = (alvo: DadoAlvo, podeFerver = true) => {
    setIgualados((atual) => (atual.includes(alvo) ? atual.filter((a) => a !== alvo) : atual));
    const { [alvo]: _, ...resto } = fervuraRef.current;
    fervuraRef.current = fervendo && podeFerver ? { ...resto, [alvo]: [] } : resto;
    setFervura(fervuraRef.current);
  };

  const buildSkillResult = (
    attributeRoll: number,
    trainingRoll: number,
    bonus: BonusDie[] = bonusDiceRef.current,
  ): DiceResult => {
    const request = rollRequest!;
    const modifier = request.modifier || 0;
    const bonusSum = bonus.reduce((sum, die) => sum + (die.naRa ? 0 : effectiveValue(die.value)), 0);
    // Dados anulados pelo Pavor aparecem como 0
    const extras = Object.values(fervuraRef.current).flat().map((v) => effectiveValue(v));
    const rolls = [...[attributeRoll, trainingRoll, ...bonus.map((die) => die.value)].map((v) => effectiveValue(v)), ...extras];
    if (modifier !== 0) rolls.push(modifier);

    const formulaParts = [
      getAttributeRollConfig(facesDe('attribute')).formula,
      `1d${facesDe('training')}`,
      ...bonus.map((die) => `+ 1d${die.sides}${die.naRa ? ' (RA)' : ''}`),
    ];
    if (extras.length) formulaParts.push('+ fervura');
    if (modifier !== 0) {
      formulaParts.push(modifier > 0 ? `+ ${modifier}` : `- ${Math.abs(modifier)}`);
    }
    if (pavorValueRef.current !== null) {
      formulaParts.push(
        pavorEmbracedRef.current
          ? `+ 1d${request.pavorDie} (Pavor abraçado)`
          : `[Pavor d${request.pavorDie}: ${pavorValueRef.current}]`
      );
    }

    return {
      formula: formulaParts.join(' ').replace('+ -', '- '),
      total: effectiveValue(attributeRoll) + effectiveValue(trainingRoll) + bonusSum + extras.reduce((a, b) => a + b, 0) + embracedPavorBonus() + modifier,
      rolls,
      timestamp: new Date().toLocaleTimeString('pt-BR', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      }),
    };
  };

  const clearCriticalTimeouts = () => {
    criticalTimeoutsRef.current.forEach(timeout => clearTimeout(timeout));
    criticalTimeoutsRef.current = [];
  };

  // Crítico: revelação direta e súbita — o efeito mistério fica só no burst final.
  const revelarCritico = () => {
    setDisplayMessage('Crítico!');
    setDisplayFlash(null);
    setIsCritical(true);
    setCriticalInterferencePhase('interference');
  };

  const triggerDisplayOutcome = (
    firstRoll: number,
    secondRoll: number,
    criticalDice: number = 20,
    criticalThreshold: number = 20,
    isReroll: boolean = false
  ) => {
    // Armazenar o d20 e threshold para uso em re-rolls
    lastCriticalDiceRef.current = criticalDice;
    lastCriticalThresholdRef.current = criticalThreshold;

    // Limpar timeouts antigos de interferência crítica
    clearCriticalTimeouts();
    setDisasterPhase('none');

    if (criticalDice >= criticalThreshold) {
      revelarCritico();
    } else if (criticalDice === 1) {
      // Desastre: o dado de interferência caiu em 1 — um mau presságio silencioso
      // que desaba de repente. Duas fases: um tremor contido, depois o colapso.
      setDisplayMessage(null);
      setDisplayFlash(null);
      setIsCritical(false);
      setCriticalInterferencePhase('none');
      setDisasterPhase('building');

      const timeoutD = setTimeout(() => {
        setDisplayMessage('Desastre!');
        setDisplayFlash('fail');
        setDisasterPhase('collapse');
      }, 900);

      criticalTimeoutsRef.current = [timeoutD];
    } else {
      setDisplayMessage(null);
      setDisplayFlash(null);
      setIsCritical(false);
      setCriticalInterferencePhase('none');
    }
  };

  /**
   * Dano da arma (utils/weapons): RA do teste + bônus da arma; na rajada (Automática), RB.
   * Explosivo rola um dado extra para cada dado do teste no valor máximo.
   */
  const rollWeaponDamage = (burst = false) => {
    const info = lastAttackWeapon?.weaponAttack;
    if (!info || !rollRequest || isRolling || displayRolls.length < 2) return;

    const annul = pavorEmbracedRef.current ? null : pavorValueRef.current;
    const dice: TestDie[] = [
      { sides: facesDe('attribute'), value: effectiveValue(displayRolls[0], annul) },
      { sides: facesDe('training'), value: effectiveValue(displayRolls[1], annul) },
      ...bonusDiceRef.current.filter((die) => !die.naRa).map((die) => ({ sides: die.sides, value: effectiveValue(die.value, annul) })),
    ];
    if (pavorEmbracedRef.current && pavorValueRef.current && rollRequest.pavorDie) {
      dice.push({ sides: rollRequest.pavorDie, value: pavorValueRef.current });
    }

    const result = computeWeaponDamage({
      dice,
      damageBonus: info.damageBonus,
      explosive: info.explosive,
      burst,
      raBonus: bonusDiceRef.current.reduce((sum, die) => sum + (die.naRa ? effectiveValue(die.value, annul) : 0), 0),
      rollDie: rollFace,
    });

    const label = burst ? 'RB' : 'RA';
    const explosion = result.explosionSides.map((sides) => ` + 1d${sides}`).join('');
    const bonusText = result.bonus !== 0 ? ` ${result.bonus > 0 ? '+' : '−'} ${Math.abs(result.bonus)}` : '';
    const formula = `${label} ${result.base}${bonusText}${explosion ? `${explosion} (explosivo)` : ''}`;
    const crit = isCritical ? ' · crítico' : '';

    setDisplayMode('custom');
    setCustomFormula(formula);
    setDisplaySubtitle(`${info.name}${burst ? ' · rajada' : ''}${crit}`);
    setDisplayModifier(result.bonus);
    setDisplayMessage(isCritical && info.trespassante ? 'Trespassante: ataque extra!' : null);
    setDisplayFlash(null);
    setDisplayRolls([result.base, ...result.explosionRolls]);
    // o dado do explosivo também é seu: no máximo, ferve
    setExplosao(fervendo ? result.explosionSides.map((faces, i) => ({ faces, valores: [result.explosionRolls[i]] })) : []);
    setHistory((prev) => [
      {
        formula: `${info.name}: ${formula}`,
        total: result.total,
        rolls: [result.base, ...result.explosionRolls],
        timestamp: new Date().toLocaleTimeString('pt-BR', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        }),
      },
      ...prev.slice(0, 4),
    ]);
  };

  const reRollDice = (diceToReRoll: 'attribute' | 'training') => {
    if (!rollRequest || isRolling) return;

    setIsReRolling(diceToReRoll);
    const animationDuration = 400;
    const startTime = Date.now();

    const animateRoll = () => {
      const elapsed = Date.now() - startTime;

      if (elapsed < animationDuration) {
        setDisplayRolls((prev) => {
          const newRolls = [...prev];
          newRolls[diceToReRoll === 'attribute' ? 0 : 1] = Math.floor(Math.random() * facesDe(diceToReRoll)) + 1;
          return newRolls;
        });
        requestAnimationFrame(animateRoll);
        return;
      }

      // Final roll
      const sides = facesDe(diceToReRoll);
      const novoValor = Math.floor(Math.random() * sides) + 1;
      reiniciarFervura(diceToReRoll);
      // rolado de novo, o dado deixa de ser o número da sorte ou o do azar
      const origem = trocasRef.current[diceToReRoll]?.origem;
      if (origem === 'numero' || origem === 'azar') {
        trocasRef.current = { ...trocasRef.current, [diceToReRoll]: undefined };
        setTrocas(trocasRef.current);
      }
      setDisplayRolls((prev) => {
        const newRolls = [...prev];
        newRolls[diceToReRoll === 'attribute' ? 0 : 1] = novoValor;

        // Se já estamos em animação de interferência crítica, não reiniciá-la
        if (criticalInterferencePhase !== 'none') {
          // Apenas atualiza o resultado, sem reiniciar a animação
          // A animação continua de onde estava
        } else {
          // Usar o d20 anterior (não rolar um novo)
          const criticalDice = lastCriticalDiceRef.current;
          const criticalThreshold = lastCriticalThresholdRef.current;
          triggerDisplayOutcome(newRolls[0], newRolls[1], criticalDice, criticalThreshold, true);
        }

        setHistory((prev) => [buildSkillResult(newRolls[0], newRolls[1]), ...prev.slice(0, 4)]);

        return newRolls;
      });

      setIsReRolling(null);
    };

    animateRoll();
  };

  const rollCustomDice = () => {
    if (isRolling) return;

    setExplosao([]);
    setDisplayMode('custom');
    setCustomFormula(`${numDice}d${diceType}`);
    setDisplaySubtitle(null);
    setDisplayModifier(0);
    setDisplayMessage(null);
    setDisplayFlash(null);
    setIsRolling(true);
    setDisplayRolls(Array.from({ length: numDice }, () => Math.floor(Math.random() * diceType) + 1));

    const animationDuration = 600;
    const startTime = Date.now();

    const animateRoll = () => {
      const elapsed = Date.now() - startTime;

      if (elapsed < animationDuration) {
        setDisplayRolls(Array.from({ length: numDice }, () => Math.floor(Math.random() * diceType) + 1));
        requestAnimationFrame(animateRoll);
        return;
      }

      const rolls = Array.from({ length: numDice }, () => Math.floor(Math.random() * diceType) + 1);
      const total = rolls.reduce((sum, current) => sum + current, 0);

      const result: DiceResult = {
        formula: `${numDice}d${diceType}`,
        total,
        rolls,
        timestamp: new Date().toLocaleTimeString('pt-BR', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        }),
      };

      setHistory((prev) => [result, ...prev.slice(0, 4)]);
      setDisplayRolls(rolls);
      setIsRolling(false);
    };

    animateRoll();
  };

  const rollUnifiedDisplay = (formula: string, count: number, type: number, modifier = 0, subtitle?: string) => {
    setExplosao([]);
    setDisplayMode('custom');
    setCustomFormula(formula);
    setDisplaySubtitle(subtitle ?? null);
    setDisplayModifier(modifier);
    setDisplayMessage(null);
    setDisplayFlash(null);
    setIsRolling(true);
    setDisplayRolls(Array.from({ length: count }, () => Math.floor(Math.random() * type) + 1));

    const animationDuration = 650;
    const startTime = Date.now();
    let lastUpdate = startTime;

    const animateRoll = () => {
      const now = Date.now();
      const elapsed = now - startTime;

      if (elapsed < animationDuration) {
        if (now - lastUpdate > 40) {
          setDisplayRolls(Array.from({ length: count }, () => Math.floor(Math.random() * type) + 1));
          lastUpdate = now;
        }
        requestAnimationFrame(animateRoll);
        return;
      }

      const rolls = Array.from({ length: count }, () => Math.floor(Math.random() * type) + 1);
      const total = rolls.reduce((sum, current) => sum + current, 0) + modifier;

      const resultRolls = modifier !== 0 ? [...rolls, modifier] : rolls;

      const result: DiceResult = {
        formula,
        total,
        rolls: resultRolls,
        timestamp: new Date().toLocaleTimeString('pt-BR', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        }),
      };

      setHistory((prev) => [result, ...prev.slice(0, 4)]);
      setDisplayRolls(rolls);
      setIsRolling(false);
    };

    animateRoll();
  };

  useEffect(() => {
    if (!rollRequest) return;
    if (isRolling) return;
    if (lastProcessedRollIdRef.current === rollRequest.id) return;

    // Limpar timeouts anteriores de interferência crítica
    clearCriticalTimeouts();

    lastProcessedRollIdRef.current = rollRequest.id;
    setSettledRollId(null);
    setLastAttackWeapon(rollRequest);
    setDisplayMode('skill');
    setDisplayModifier(0);

    const attributeConfig = getAttributeRollConfig(rollRequest.attributeValue);

    const diceSides = [attributeConfig.animationDie, rollRequest.trainingDie];


    setDisplayMessage(null);
    setDisplayFlash(null);
    setPavorValue(null);
    pavorValueRef.current = null;
    setPavorEmbraced(false);
    setConfirmingEmbrace(false);
    pavorEmbracedRef.current = false;
    setBonusDice([]);
    bonusDiceRef.current = [];
    fervuraRef.current = {};
    setFervura({});
    const { previsto } = rollRequest;
    trocasRef.current = previsto === undefined
      ? {}
      : { attribute: { id: rollRequest.id, origem: 'previsto', alvo: 'attribute', valor: previsto, faces: rollRequest.attributeValue } };
    setTrocas(trocasRef.current);
    setIgualados([]);
    setPorSorte(false);
    setExplosao([]);
    setProntidao('off');
    setProntidaoUsed([]);
    setProntidaoHint(null);
    setIsRolling(true);

    // Um resultado de cada vez, com a tensão da rolagem de sanidade e o visual de sempre dos
    // dados: os números trocam como um rolo perdendo força (utils/reelRoll); o de atributo
    // freia e trava (o total mostra "X + ?"); o de perícia fica sozinho (o outro apaga, ele
    // cresce), os dados tremem cada vez mais e ele se arrasta número a número até parar; um
    // instante de silêncio e o resultado bate (clarão). No celular cada dado que trava
    // vibra. O resultado sai já no começo; a animação só decide quando mostrar.
    // Com movimento reduzido fica curta como antes.
    const baseAttributeRoll = previsto ?? rollAttributeValue(rollRequest.attributeValue);
    const baseTrainingRoll = Math.floor(Math.random() * rollRequest.trainingDie) + 1;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const plans = [
      planReel(diceSides[0], baseAttributeRoll, TEST_REELS.first),
      planReel(diceSides[1], baseTrainingRoll, TEST_REELS.last),
    ];
    const firstEnd = reelEnd(TEST_REELS.first) * 1000;
    const lastStart = TEST_REELS.last.stopAt * 1000;
    const lastEnd = reelEnd(TEST_REELS.last) * 1000;
    const finishAt = reduced ? 650 : lastEnd + TEST_REELS.silence * 1000;
    // o dado previsto já está na mesa: só o outro rola
    let firstLocked = previsto !== undefined && !reduced;
    let lastLocked = false;
    const buzz = (pattern: number | number[]) => {
      if (!reduced) navigator.vibrate?.(pattern);
    };
    const startTime = performance.now();
    setLockedAttribute(previsto !== undefined);
    setLockedTraining(false);
    const shown = plans.map((plan) => reelFace(plan.offset, plan.sides));
    if (previsto !== undefined) {
      shown[0] = previsto;
      setDisplayRolls([...shown]);
    }

    const animateRoll = () => {
      const elapsed = performance.now() - startTime;
      const shake = diceShakeRef.current;

      if (elapsed < finishAt) {
        if (reduced) {
          setDisplayRolls(diceSides.map((sides, d) => (d === 0 && previsto) || Math.floor(Math.random() * sides) + 1));
        } else {
          // número de cada dado segue o rolo; o travado mostra o valor sorteado
          let changed = false;
          plans.forEach((plan, d) => {
            if (d === 0 && previsto !== undefined) return;
            const { pos, done } = reelPosition(plan, elapsed / 1000);
            const face = done ? plan.value : reelFace(pos, plan.sides);
            if (face !== shown[d]) {
              shown[d] = face;
              changed = true;
            }
          });
          if (changed) setDisplayRolls([...shown]);
          if (!firstLocked && elapsed >= firstEnd) {
            firstLocked = true;
            setLockedAttribute(true);
            buzz(12);
          }
          // tremor crescendo enquanto o último dado se arrasta
          if (shake) {
            const u = Math.min(1, Math.max(0, (elapsed - lastStart) / (lastEnd - lastStart)));
            const amp = firstLocked && !lastLocked && elapsed > lastStart ? 1 + u * 3.5 : 0;
            // vai para variáveis CSS: o dado treme dentro do próprio cartão (rollReel.css)
            shake.style.setProperty('--roll-shake-x', `${amp ? (Math.random() - 0.5) * amp : 0}px`);
            shake.style.setProperty('--roll-shake-y', `${amp ? (Math.random() - 0.5) * amp : 0}px`);
          }
          if (!lastLocked && elapsed >= lastEnd) {
            lastLocked = true; // silêncio antes do resultado bater
            setLockedTraining(true);
            buzz(18);
          }
        }
        requestAnimationFrame(animateRoll);
        return;
      }

      if (shake) {
        shake.style.removeProperty('--roll-shake-x');
        shake.style.removeProperty('--roll-shake-y');
      }
      if (!reduced) setImpact((n) => n + 1);
      setLockedAttribute(false);
      setLockedTraining(false);
      buzz([30, 50, 40]);
      const modifier = rollRequest.modifier || 0;

      const criticalDice = rollRequest.forceInterference ?? (Math.floor(Math.random() * 20) + 1);
      const criticalThreshold = rollRequest.criticalThreshold ?? 20;
      setCriticalHistory((prev) => [
        { value: criticalDice, timestamp: new Date().toLocaleTimeString('pt-BR') },
        ...prev,
      ].slice(0, 6));

      const finalRolls = [baseAttributeRoll, baseTrainingRoll];
      if (modifier !== 0) finalRolls.push(modifier);

      // Dado de Pavor rola junto com o teste
      const pavor = rollRequest.pavorDie ? Math.floor(Math.random() * rollRequest.pavorDie) + 1 : null;
      setPavorValue(pavor);
      pavorValueRef.current = pavor;
      if (pavor === 1) {
        // Vencendo o Pavor: o efeito de medo termina (depois que o resultado aparece)
        setTimeout(() => onPavorOvercome?.(), 900);
      }

      triggerDisplayOutcome(baseAttributeRoll, baseTrainingRoll, criticalDice, criticalThreshold);

      setDisplayRolls(finalRolls);

      const bonus = (rollRequest.bonusDiceSides ?? []).map((sides, i) => ({
        id: i,
        sides,
        value: Math.floor(Math.random() * sides) + 1,
      }));
      setBonusDice(bonus);
      bonusDiceRef.current = bonus;
      (['attribute', 'training', ...bonus.map((die) => die.id)] as DadoAlvo[]).forEach((alvo) => reiniciarFervura(alvo));
      setHistory((prev) => [buildSkillResult(baseAttributeRoll, baseTrainingRoll, bonus), ...prev.slice(0, 4)]);
      setIsRolling(false);
      setSettledRollId(rollRequest.id);
    };

    animateRoll();
  }, [rollRequest, isRolling]);

  useEffect(() => {
    if (!damageRollRequest) return;
    if (isRolling) return;
    if (lastProcessedDamageRollIdRef.current === damageRollRequest.id) return;

    lastProcessedDamageRollIdRef.current = damageRollRequest.id;

    const bonus = Number(damageRollRequest.modifier || 0);
    const formula = `${damageRollRequest.diceCount}d${damageRollRequest.diceType}${bonus !== 0 ? ` + ${bonus}` : ''
      }`;

    rollUnifiedDisplay(
      formula,
      damageRollRequest.diceCount,
      damageRollRequest.diceType,
      bonus,
      `${damageRollRequest.weaponName} - Dano`
    );
  }, [damageRollRequest, isRolling]);

  // Elementos do painel usados pelos efeitos de Crítico e Desastre
  const getFxTargets = () => {
    const panel = containerRef.current?.querySelector('.display-panel') as HTMLElement | null;
    return {
      panel,
      dice: panel ? Array.from(panel.querySelectorAll<HTMLElement>('.dice-attribute, .dice-training')) : [],
      diceCaptions: panel ? Array.from(panel.querySelectorAll<HTMLElement>('.dice-caption')) : [],
      underline: panel?.querySelector<HTMLElement>('.total-underline') ?? null,
      strike: panel?.querySelector<HTMLElement>('.total-strike') ?? null,
      message: panel?.querySelector<HTMLElement>('.result-message') ?? null,
      layer: panel?.querySelector<HTMLElement>('.disaster-layer') ?? null,
    };
  };

  const resetFx = (els: HTMLElement[]) => {
    els.forEach((el) => {
      anime.remove(el);
      el.style.opacity = '';
      el.style.filter = '';
      el.style.transform = '';
      el.style.letterSpacing = '';
      el.style.clipPath = '';
      el.style.color = '';
    });
  };

  // Crítico — "o tempo para": os dados recuam e o total fica em foco; uma linha
  // fina se desenha sob ele e a mensagem é revelada da esquerda para a direita.
  useEffect(() => {
    const { panel, dice, diceCaptions, underline, message } = getFxTargets();
    if (!panel) return;

    if (criticalInterferencePhase === 'interference') {
      anime({
        targets: [...dice, ...diceCaptions],
        opacity: [{ value: 0.25, duration: 380, easing: 'easeOutQuad' }, { value: 1, duration: 900, delay: 700, easing: 'easeInOutSine' }],
      });
      if (totalRef.current) {
        anime({
          targets: totalRef.current,
          letterSpacing: ['0em', '0.12em', '0.04em'],
          duration: 1400,
          delay: 450,
          easing: 'easeInOutQuart',
        });
      }
      if (underline) {
        anime({ targets: underline, scaleX: [0, 1], opacity: [1, 1], duration: 600, delay: 300, easing: 'easeInOutQuart' });
      }
      if (message) {
        message.style.clipPath = 'inset(0 100% 0 0)';
        anime({
          targets: message,
          clipPath: ['inset(0 100% 0 0)', 'inset(0 0% 0 0)'],
          opacity: [1, 1],
          duration: 600,
          delay: 450,
          easing: 'easeInOutQuart',
        });
      }
    }

    if (criticalInterferencePhase === 'none') {
      resetFx([...dice, ...diceCaptions, ...(message ? [message] : [])]);
      if (totalRef.current) resetFx([totalRef.current]);
      if (underline) {
        anime.remove(underline);
        underline.style.transform = '';
        underline.style.opacity = '';
      }
    }
  }, [criticalInterferencePhase]);

  // Desastre — "queda de sinal": a cor se esvai em silêncio; no colapso os
  // hologramas apagam por um instante e voltam fracos, um traço risca o total
  // e a mensagem desce revelada de cima para baixo.
  useEffect(() => {
    const { panel, dice, strike, message, layer } = getFxTargets();
    if (!panel) return;

    if (disasterPhase === 'building') {
      anime({ targets: dice, filter: ['saturate(1) brightness(1)', 'saturate(0.15) brightness(0.7)'], duration: 900, easing: 'easeInSine' });
      if (layer) anime({ targets: layer, opacity: [0, 0.35], duration: 900, easing: 'easeInSine' });
    }

    if (disasterPhase === 'collapse') {
      // Apagão curto e retorno fraco, como uma oscilação de energia
      anime({
        targets: dice,
        opacity: [
          { value: 0, duration: 40 },
          { value: 0.7, duration: 60 },
          { value: 0, duration: 50 },
          { value: 0.55, duration: 400, easing: 'easeOutQuad' },
        ],
        easing: 'linear',
      });
      if (totalRef.current) {
        anime({
          targets: totalRef.current,
          opacity: [{ value: 0, duration: 60 }, { value: 1, duration: 350, delay: 120 }],
          color: '#fca5a5',
          easing: 'easeOutQuad',
        });
      }
      if (strike) {
        anime({ targets: strike, scaleX: [0, 1], opacity: [1, 1], duration: 450, delay: 300, easing: 'easeOutExpo' });
      }
      if (layer) anime({ targets: layer, opacity: [0.35, 0.6], duration: 500, easing: 'easeOutQuad' });
      if (message) {
        message.style.clipPath = 'inset(0 0 100% 0)';
        anime({
          targets: message,
          clipPath: ['inset(0 0 100% 0)', 'inset(0 0 0% 0)'],
          opacity: [1, 1],
          duration: 550,
          delay: 350,
          easing: 'easeOutQuart',
        });
      }
    }

    if (disasterPhase === 'none') {
      resetFx([...dice, ...(message ? [message] : [])]);
      if (totalRef.current) resetFx([totalRef.current]);
      if (strike) {
        anime.remove(strike);
        strike.style.transform = '';
        strike.style.opacity = '';
      }
      if (layer) {
        anime.remove(layer);
        layer.style.opacity = '';
      }
    }
  }, [disasterPhase]);

  // Cleanup dos timeouts de interferência crítica ao desmontar
  useEffect(() => {
    return () => {
      clearCriticalTimeouts();
      disasterLoopRef.current?.pause();
    };
  }, []);

  // ---------- Valores derivados para a interface ----------

  const ATTRIBUTE_COLOR = '#3b82f6';
  const TRAINING_COLOR = '#a855f7';
  const BONUS_COLOR = '#f59e0b';
  const PAVOR_COLOR = '#7f1d1d';
  const TROCA = { numero: { nome: 'Sorte', cor: COR_ENERGIA }, azar: { nome: 'Azar', cor: COR_ENERGIA }, presa: { nome: 'Presa', cor: '#ff1744' }, guardado: { nome: 'Guardado', cor: COR_MORTE }, previsto: { nome: 'Visto', cor: COR_CONHECIMENTO } };
  const annulPavor = pavorEmbraced ? null : pavorValue;
  const canClickPavor =
    !isRolling && isReRolling === null && pavorValue !== null && !pavorEmbraced && !pavorOvercome && !!onEmbracePavor;

  // Abraçando o Pavor: gasta 5 de Determinação e converte o Dado de Pavor em dado bônus
  const embracePavor = () => {
    setConfirmingEmbrace(false);
    if (!canClickPavor || !canEmbracePavor || !onEmbracePavor?.()) return;
    pavorEmbracedRef.current = true;
    setPavorEmbraced(true);
    setHistory((prev) =>
      prev.length
        ? [{ ...buildSkillResult(displayRolls[0], displayRolls[1]), timestamp: prev[0].timestamp }, ...prev.slice(1)]
        : prev
    );
    const pavorDieEl = containerRef.current?.querySelector('.pavor-die');
    if (pavorDieEl) anime({ targets: pavorDieEl, scale: [1, 1.18, 1], rotate: [0, 8, 0], duration: 600, easing: 'easeOutBack' });
  };

  const hasSkillResult = displayMode === 'skill' && displayRolls.length >= 2 && !!rollRequest;
  // Dados bônus mostrados: os do pedido enquanto rola; depois, os rolados (inclui os comprados com ímpeto)
  const shownBonusSides = isRolling ? rollRequest?.bonusDiceSides ?? [] : bonusDice.map((die) => die.sides);
  // Dados que podem ferver, com tudo o que já saiu neles. Dado anulado pelo Pavor não ferve.
  const podemFerver: Array<{ chave: string; alvo: DadoAlvo | null; faces: number; valores: number[] }> = isRolling
    ? []
    : hasSkillResult
      ? [
          { alvo: 'attribute' as DadoAlvo, faces: facesDe('attribute'), valor: displayRolls[0] },
          { alvo: 'training' as DadoAlvo, faces: facesDe('training'), valor: displayRolls[1] },
          ...bonusDice.filter((die) => !die.naRa).map((die) => ({ alvo: die.id as DadoAlvo, faces: die.sides, valor: die.value })),
        ]
          .filter(({ alvo }) => fervura[alvo])
          .map(({ alvo, faces, valor }) => ({ chave: String(alvo), alvo, faces, valores: [valor, ...fervura[alvo]] }))
      : explosao.map((d, i) => ({ chave: `explosao-${i}`, alvo: null, ...d }));
  const fervidos = podemFerver.flatMap(({ chave, faces, valores }) => valores.slice(1).map((valor, i) => ({ id: `${chave}-${i}`, faces, valor })));
  const aFerver = podemFerver.filter(({ faces, valores }) => esperaFerver(faces, valores) && !isAnnulled(faces, hasSkillResult ? annulPavor : null));
  // A altura da caixa é fixa para a página não pular; com fervura ela cresce e mostra tudo
  const comFervura = fervidos.length > 0 || aFerver.length > 0;
  const skillTotal = hasSkillResult
    ? effectiveValue(displayRolls[0], annulPavor) + effectiveValue(displayRolls[1], annulPavor)
      + bonusDice.reduce((sum, die) => sum + (die.naRa ? 0 : effectiveValue(die.value, annulPavor)), 0)
      + fervidos.reduce((sum, die) => sum + effectiveValue(die.valor, annulPavor), 0)
      + (pavorEmbraced ? pavorValue ?? 0 : 0)
      + (rollRequest!.modifier || 0)
    : null;
  const customTotal = displayMode === 'custom' && displayRolls.length > 0
    ? displayRolls.reduce((a, b) => a + b, 0) + displayModifier
    : null;
  const shownTotal = displayMode === 'skill' ? skillTotal : customTotal;
  // os dados pararam, mas o azar do Afortunado ainda vai derrubar o maior
  const azarPendente = hasSkillResult && !isRolling && !!rollRequest!.azar && settledRollId === rollRequest!.id && azarCobrado !== rollRequest!.id;
  const isBusy = isRolling || isReRolling !== null || azarPendente;
  const bonusRa = bonusDice.reduce((sum, die) => sum + (die.naRa ? effectiveValue(die.value, annulPavor) : 0), 0);

  useEffect(() => {
    if (!onTestResult || !rollRequest || settledRollId !== rollRequest.id || isBusy || skillTotal === null) return;
    onTestResult({
      id: rollRequest.id,
      arma: !!rollRequest.weaponName,
      dados: [
        { valor: effectiveValue(displayRolls[0], annulPavor), faces: facesDe('attribute') },
        { valor: effectiveValue(displayRolls[1], annulPavor), faces: facesDe('training') },
        ...bonusDice.filter((die) => !die.naRa).map((die) => ({ valor: effectiveValue(die.value, annulPavor), faces: die.sides })),
      ],
      ...(bonusRa ? { bonusRa } : {}),
      total: skillTotal,
      ...(pavorEmbraced && pavorValue ? { pavorAbracado: pavorValue } : {}),
      critico: isCritical,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settledRollId, isBusy, displayRolls, bonusDice, pavorEmbraced, isCritical, fervura, trocas]);

  // As cartas de poder precisam saber quais dados estão na mesa
  const naMesa = hasSkillResult && !isBusy && settledRollId === rollRequest!.id;
  // os anulados pelo Pavor valem 0: não estão no máximo
  const cheios = naMesa
    ? noMaximo<DadoAlvo>(
        [
          { alvo: 'attribute', valor: effectiveValue(displayRolls[0], annulPavor), faces: facesDe('attribute') },
          { alvo: 'training', valor: effectiveValue(displayRolls[1], annulPavor), faces: facesDe('training') },
          ...bonusDice.filter((die) => !die.naRa).map((die) => ({ alvo: die.id, valor: effectiveValue(die.value, annulPavor), faces: die.sides })),
        ],
        igualados,
      )
    : [];
  // Golpe de sorte: dois no máximo são crítico, por cima do presságio; se um deles mudar, volta a valer o presságio
  // a falha crítica da torre derrubada (presságio forçado em 1) não tem escapatória
  const bateuSorte = golpeDeSorte && rollRequest?.forceInterference !== 1 && cheios.length >= DADOS_DO_GOLPE;
  useEffect(() => {
    if (!naMesa) return;
    if (bateuSorte && !isCritical) {
      clearCriticalTimeouts();
      setDisasterPhase('none');
      revelarCritico();
      setPorSorte(true);
    } else if (!bateuSorte && porSorte) {
      setPorSorte(false);
      triggerDisplayOutcome(displayRolls[0], displayRolls[1], lastCriticalDiceRef.current, lastCriticalThresholdRef.current);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [naMesa, bateuSorte, isCritical, porSorte]);
  useEffect(() => {
    onTesteNaMesa?.(
      naMesa
        ? {
            id: rollRequest!.id,
            total: skillTotal!,
            aviso: displayMessage ?? undefined,
            dados: [
              { alvo: 'attribute', valor: displayRolls[0], faces: facesDe('attribute') },
              { alvo: 'training', valor: displayRolls[1], faces: facesDe('training') },
              ...bonusDice.map((die) => ({ alvo: die.id, valor: die.value, faces: die.sides })),
            ],
            noMaximo: cheios,
          }
        : null,
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [naMesa, displayRolls, bonusDice, trocas, skillTotal, displayMessage, cheios.join()]);

  const status: { label: string; color: string } = isBusy
    ? { label: 'Rolando', color: '#fbbf24' }
    : criticalInterferencePhase === 'interference'
        ? { label: bateuSorte ? 'Sorte' : 'Crítico', color: '#c084fc' }
        : disasterPhase !== 'none'
          ? { label: 'Desastre', color: '#ef4444' }
          : displayFlash === 'fail'
            ? { label: 'Falha', color: '#f87171' }
            : shownTotal !== null
              ? { label: 'Resultado', color: '#ff1744' }
              : { label: 'Aguardando', color: '#71717a' };

  const panelBorder = criticalInterferencePhase === 'interference'
    ? '#a855f7'
    : disasterPhase !== 'none'
      ? '#b91c1c'
      : displayFlash === 'fail'
        ? '#fca5a5'
        : 'var(--primary)'; // acompanha o tema (muda de cor no Pavor)

  // Total: conta de 0 até o valor final quando o resultado sai
  const totalRef = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = totalRef.current;
    if (!el || shownTotal === null || isBusy) return;
    const counter = { value: 0 };
    anime({
      targets: counter,
      value: shownTotal,
      round: 1,
      duration: 550,
      easing: 'easeOutExpo',
      update: () => {
        el.textContent = String(counter.value);
      },
    });
    anime({ targets: el, scale: [1.6, 1], opacity: [0.2, 1], duration: 650, easing: 'easeOutElastic(1, .6)' });
  }, [shownTotal, isBusy]);

  // Pavor: quando o resultado sai, os dados anulados tremem, perdem a cor e são riscados
  useEffect(() => {
    const panel = containerRef.current?.querySelector('.display-panel');
    if (!panel || isBusy) return;
    const annulled = Array.from(panel.querySelectorAll<HTMLElement>('.annul-fx.is-annulled'));
    const intact = Array.from(panel.querySelectorAll<HTMLElement>('.annul-fx:not(.is-annulled)'));
    intact.forEach((el) => {
      anime.remove(el);
      el.style.filter = '';
      el.style.opacity = '';
      el.style.transform = '';
    });
    if (!annulled.length) return;
    const pavorDieEl = panel.querySelector<HTMLElement>('.pavor-die');
    if (pavorDieEl) {
      anime({ targets: pavorDieEl, scale: [1, 1.12, 1], duration: 500, easing: 'easeOutQuad' });
    }
    anime({
      targets: annulled,
      translateX: [{ value: -3, duration: 50 }, { value: 3, duration: 50 }, { value: -2, duration: 50 }, { value: 0, duration: 60 }],
      delay: 250,
      easing: 'linear',
    });
    anime({
      targets: annulled,
      filter: ['grayscale(0) brightness(1)', 'grayscale(1) brightness(0.35)'],
      opacity: [1, 0.55],
      delay: 400,
      duration: 500,
      easing: 'easeOutQuad',
    });
    anime({
      targets: panel.querySelectorAll('.annul-slash'),
      scaleX: [0, 1],
      delay: 450,
      duration: 380,
      easing: 'easeOutExpo',
    });
  }, [isBusy, pavorValue, pavorEmbraced, displayRolls, bonusDice]);

  // Histórico: o registro mais novo entra deslizando
  const historyListRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const first = historyListRef.current?.firstElementChild;
    if (!first) return;
    anime({ targets: first, opacity: [0, 1], translateX: [-24, 0], duration: 450, easing: 'easeOutExpo' });
  }, [history]);

  // Reescreve o registro do teste atual no histórico (depois de ajustes no resultado)
  const rewriteCurrentResult = (attributeRoll: number, trainingRoll: number, bonus: BonusDie[]) => {
    setHistory((prev) =>
      prev.length
        ? [{ ...buildSkillResult(attributeRoll, trainingRoll, bonus), timestamp: prev[0].timestamp }, ...prev.slice(1)]
        : prev
    );
  };

  // Troca o resultado de um dado bônus do teste na tela
  const trocarBonus = (id: number, value: number, podeFerver = true) => {
    const bonus = bonusDiceRef.current.map((die) => (die.id === id ? { ...die, value } : die));
    setBonusDice(bonus);
    bonusDiceRef.current = bonus;
    const die = bonus.find((d) => d.id === id);
    if (die && !die.naRa) reiniciarFervura(id, podeFerver);
    rewriteCurrentResult(displayRolls[0], displayRolls[1], bonus);
  };

  // Afortunado perdido: um instante com os dados à vista, e o maior cai para o menor
  useEffect(() => {
    if (!azarPendente) return;
    const id = rollRequest!.id;
    const t = window.setTimeout(() => {
      setAzarCobrado(id);
      const golpe = igualarMaior<DadoAlvo>([
        { alvo: 'attribute', valor: displayRolls[0], faces: facesDe('attribute') },
        { alvo: 'training', valor: displayRolls[1], faces: facesDe('training') },
        ...bonusDiceRef.current.map((die) => ({ alvo: die.id, valor: die.value, faces: die.sides })),
      ]);
      if (!golpe) return;
      const { alvo, valor } = golpe;
      navigator.vibrate?.([20, 40, 60]);
      if (typeof alvo === 'number') trocarBonus(alvo, valor, false);
      else {
        trocasRef.current = { ...trocasRef.current, [alvo]: { id, origem: 'azar', alvo, valor, faces: facesDe(alvo) } };
        setTrocas(trocasRef.current);
        reiniciarFervura(alvo, false);
        const rolls = [...displayRolls];
        rolls[alvo === 'attribute' ? 0 : 1] = valor;
        setDisplayRolls(rolls);
        rewriteCurrentResult(rolls[0], rolls[1], bonusDiceRef.current);
      }
      setIgualados([alvo]);
    }, 900);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [azarPendente]);

  // Uma carta trouxe um dado e o jogador escolheu qual dos seus ele substitui
  const trocaFeita = useRef<number | null>(null);
  useEffect(() => {
    if (!trocaDeDado || trocaFeita.current === trocaDeDado.id || !naMesa) return;
    trocaFeita.current = trocaDeDado.id;
    const { alvo, faces, valor, origem } = trocaDeDado;
    // o dado guardado não foi rolado agora: no máximo, não ferve
    const podeFerver = origem === 'presa';
    if (typeof alvo === 'number') {
      bonusDiceRef.current = bonusDiceRef.current.map((die) => (die.id === alvo ? { ...die, sides: faces } : die));
      trocarBonus(alvo, valor, podeFerver);
      return;
    }
    trocasRef.current = { ...trocasRef.current, [alvo]: trocaDeDado };
    setTrocas(trocasRef.current);
    reiniciarFervura(alvo, podeFerver);
    const rolls = [...displayRolls];
    rolls[alvo === 'attribute' ? 0 : 1] = valor;
    setDisplayRolls(rolls);
    rewriteCurrentResult(rolls[0], rolls[1], bonusDiceRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trocaDeDado]);

  // Sangue fervente: o jogador rola de novo cada dado que ferveu
  const rolarFervura = ({ chave, alvo, faces }: (typeof podemFerver)[number], i: number) => {
    if (isBusy || fervendoAgora) return;
    setFervendoAgora(chave);
    const teste = lastProcessedRollIdRef.current;
    const antes = alvo !== null ? fervuraRef.current[alvo] : null;
    rolagemFervura.rolar([faces], ([valor]) => {
      setFervendoAgora(null);
      if (teste !== lastProcessedRollIdRef.current) return; // outro teste começou no meio
      if (alvo !== null) {
        if (!antes || fervuraRef.current[alvo] !== antes) return; // o dado mudou no meio
        fervuraRef.current = { ...fervuraRef.current, [alvo]: [...antes, valor] };
        setFervura(fervuraRef.current);
        rewriteCurrentResult(displayRolls[0], displayRolls[1], bonusDiceRef.current);
        return;
      }
      setExplosao((atual) => atual.map((d, j) => (j === i ? { ...d, valores: [...d.valores, valor] } : d)));
      setDisplayRolls((atual) => [...atual, valor]);
      setHistory((atual) => atual.map((h, j) => (j === 0 ? { ...h, formula: h.formula.endsWith('fervura') ? h.formula : `${h.formula} + fervura`, total: h.total + valor, rolls: [...h.rolls, valor] } : h)));
    });
  };

  // Analista: gasta 1 marcador para mudar o dado (entre 1 e o máximo do dado)
  const adjustWithAnalysis = (kind: DadoAlvo, delta: number) => {
    if (!analysisTools || !rollRequest || !hasSkillResult || isBusy) return;
    if (typeof kind === 'number') {
      const die = bonusDiceRef.current.find((d) => d.id === kind);
      const value = die && adjustDieResult(die.value, delta, die.sides);
      if (!die || value === die.value || !analysisTools.onSpendMarker(rollRequest.id)) return;
      trocarBonus(kind, value!);
      return;
    }
    const index = kind === 'attribute' ? 0 : 1;
    const sides = facesDe(kind);
    const current = displayRolls[index];
    const next = adjustDieResult(current, delta, sides);
    if (next === current || !analysisTools.onSpendMarker(rollRequest.id)) return;
    const rolls = [...displayRolls];
    rolls[index] = next;
    reiniciarFervura(kind);
    setDisplayRolls(rolls);
    rewriteCurrentResult(rolls[0], rolls[1], bonusDiceRef.current);
  };

  // Executor (Ímpeto controlado): compra um dado bônus depois da rolagem
  const addImpetoDie = (cost: number, sides: number, naRa = false) => {
    if (!executorTools || !hasSkillResult || isBusy || !executorTools.onSpendImpeto(cost)) return;
    const bonus = [...bonusDiceRef.current, { id: Date.now(), sides, value: Math.floor(Math.random() * sides) + 1, naRa }];
    setBonusDice(bonus);
    bonusDiceRef.current = bonus;
    if (!naRa) reiniciarFervura(bonus[bonus.length - 1].id);
    rewriteCurrentResult(displayRolls[0], displayRolls[1], bonus);
  };

  const markFailure = () => {
    if (!executorTools || !rollRequest || failMarkedRollId === rollRequest.id) return;
    executorTools.onFail();
    setFailMarkedRollId(rollRequest.id);
  };

  /** Confere, cobra (só no primeiro dado) e marca o dado escolhido com a Prontidão. */
  const usarProntidao = (alvo: DadoAlvo, value: number): boolean => {
    if (!prontidaoTools) return false;
    if (prontidaoUsed.includes(alvo)) {
      setProntidaoHint('Esse dado já foi re-rolado nesta Prontidão.');
      return false;
    }
    if (!canProntidaoReroll(value, prontidaoTools.rank)) {
      setProntidaoHint('Dados com resultado 1 só com Prontidão no Máximo.');
      return false;
    }
    if (prontidao === 'armed' && !prontidaoTools.onPay()) {
      setProntidaoHint(`Prontidão exige ${PRONTIDAO_COST} PD.`);
      setProntidao('off');
      return false;
    }
    setProntidaoHint(null);
    setProntidaoUsed((prev) => [...prev, alvo]);
    setProntidao(prontidaoAllowsMultiple(prontidaoTools.rank) ? 'paid' : 'off');
    return true;
  };

  const rerrolarBonus = (die: BonusDie) => {
    if (!isBusy && prontidao !== 'off' && usarProntidao(die.id, die.value)) {
      trocarBonus(die.id, Math.floor(Math.random() * die.sides) + 1);
    }
  };

  // Clique em um dado: com Prontidão armada, cobra 2 PD e re-rola; senão re-rola livre (como antes)
  const handleDieClick = (kind: 'attribute' | 'training', value: number | undefined) => {
    if (prontidao !== 'off' && prontidaoTools) {
      if (value !== undefined && usarProntidao(kind, value)) reRollDice(kind);
      return;
    }
    reRollDice(kind);
  };

  // Análise: um marcador muda o dado em ±1 (ou ±2, com Análise instintiva aprimorada)
  const ajusteAnalise = (alvo: DadoAlvo, value: number | undefined, sides: number) => {
    if (!analysisTools || analysisTools.markers <= 0 || !hasSkillResult || isBusy || value === undefined) return null;
    const deltas = analysisTools.passo(rollRequest!.id) === 2 ? [-1, 1, -2, 2] : [-1, 1];
    return (
      <div className="analysis-adjust grid grid-cols-2 gap-1">
        {deltas.map((delta) => {
          const rotulo = `${delta > 0 ? '+' : '−'}${Math.abs(delta)}`;
          return (
            <button
              key={delta}
              type="button"
              onClick={() => adjustWithAnalysis(alvo, delta)}
              disabled={adjustDieResult(value, delta, sides) === value}
              title={`Gastar 1 marcador de análise: ${rotulo} neste dado`}
              className="w-6 h-5 text-[11px] font-mono font-bold border leading-none disabled:opacity-25"
              style={{ borderColor: PROFILES.analista.color, color: PROFILES.analista.color }}
            >
              {rotulo}
            </button>
          );
        })}
      </div>
    );
  };

  const dieCard = (
    kind: 'attribute' | 'training',
    sides: number,
    value: number | undefined,
    color: string,
    caption: string,
    detail: string,
  ) => {
    const locked = isRolling && (kind === 'attribute' ? lockedAttribute : lockedTraining);
    const busy = (isRolling && !locked) || isReRolling === kind;
    const annulled = !busy && value !== undefined && isAnnulled(value, annulPavor);
    return (
      <div className="flex flex-col items-center gap-1 min-w-0" data-reel-role={kind === 'attribute' ? 'dim' : 'focus'} data-locked={locked ? '' : undefined}>
        <button
          onClick={() => handleDieClick(kind, value)}
          disabled={isBusy || !hasSkillResult}
          title={
            !hasSkillResult
              ? undefined
              : prontidao !== 'off'
                ? 'Prontidão: re-rolar este dado'
                : 'Clique para re-rolar este dado'
          }
          className={`dice-${kind} group relative w-full aspect-square max-w-[120px] bg-black border-2 overflow-hidden transition-shadow disabled:cursor-default`}
          style={{
            borderColor: color,
            boxShadow: prontidao !== 'off' && !prontidaoUsed.includes(kind) && hasSkillResult
                ? `0 0 0 2px ${PROFILES.vigilante.color}, 0 0 16px ${PROFILES.vigilante.color}88`
                : busy
                ? `0 0 18px ${color}aa`
                : `inset 0 0 18px ${color}33`,
          }}
        >
          {/* roll-fx: crescer, tremer e tranco da rolagem, dentro do cartão (rollReel.css) */}
          <div className="roll-fx absolute inset-0">
            <div className={`annul-fx absolute inset-0 ${annulled ? 'is-annulled' : ''}`}>
              <HoloDie
                sides={sides}
                label={value ?? '–'}
                rolling={busy}
                color={color}
                opacity={1.6}
                className="absolute inset-0"
              />
            </div>
          </div>
          {annulled && <AnnulSlash />}
          <span
            className="absolute top-1 left-1 text-[9px] font-mono font-bold px-1 leading-4 text-black pointer-events-none"
            style={{ backgroundColor: color }}
          >
            d{sides}
          </span>
        </button>
        <div className="dice-caption text-center leading-tight">
          <div className="text-[10px] font-bold uppercase tracking-widest" style={{ color }}>{caption}</div>
          <div className="text-[10px] font-mono text-white/50 truncate max-w-[110px]">{detail}</div>
        </div>
        {/* Analista: marcadores de análise mudam o dado em ±1 */}
        {ajusteAnalise(kind, value, sides)}
      </div>
    );
  };

  return (
    <div className="space-y-4" ref={containerRef}>
      {/* ================= DISPLAY DE TESTES ================= */}
      <div
        className={`display-panel relative overflow-hidden border-2 bg-black p-4 ${comFervura ? 'min-h-[27rem]' : 'h-[27rem]'} flex flex-col transition-colors duration-700`}
        style={{ borderColor: panelBorder }}
      >
        {/* rolagem: clarão quando o resultado bate */}
        {impact > 0 && <div key={impact} className="roll-impact-flash absolute inset-0 pointer-events-none z-20" />}
        {/* Brilho de fundo do holograma */}
        <div
          className="absolute inset-0 pointer-events-none transition-opacity duration-700"
          style={{
            background: `radial-gradient(ellipse at 50% 40%, color-mix(in srgb, ${panelBorder} 13%, transparent) 0%, transparent 70%)`,
            opacity: criticalInterferencePhase === 'interference' ? 1 : 0.6,
          }}
        />
        <div className="disaster-layer absolute inset-0 pointer-events-none overflow-hidden opacity-0">
          <div
            className="absolute inset-0"
            style={{ background: 'radial-gradient(circle at 50% 35%, rgba(127,0,0,0.18) 0%, rgba(0,0,0,0.92) 75%)' }}
          />
        </div>

        {/* Altura fixa: o conteúdo variável rola dentro do painel e não empurra a página */}
        <div className="relative flex flex-col flex-1 min-h-0">
          {/* Cabeçalho */}
          <div className="flex items-center justify-between gap-2 mb-3">
            <h3 className="font-display text-2xl leading-[0.75] text-primary uppercase">Testes</h3>
            <span
              className={`flex items-center gap-1.5 border px-1.5 h-5 text-[9px] font-mono font-bold uppercase tracking-widest ${isBusy ? 'animate-pulse' : ''}`}
              style={{ borderColor: status.color, color: status.color }}
            >
              <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: status.color }} />
              {status.label}
            </span>
          </div>

          {/* O que está sendo rolado */}
          <div className="border-l-2 border-primary pl-2 mb-4 h-[38px] shrink-0 overflow-hidden">
            {displayMode === 'skill' && rollRequest ? (
              <>
                <div className="font-display text-lg leading-none text-white uppercase truncate">{rollRequest.periciaName}</div>
                <div className="text-[10px] font-mono text-white/50 mt-1">
                  {getAttributeRollConfig(rollRequest.attributeValue).formula} + 1d{rollRequest.trainingDie}
                  {shownBonusSides.map((sides) => ` + 1d${sides}`).join('')}
                  {rollRequest.modifier ? ` ${rollRequest.modifier > 0 ? '+' : '−'} ${Math.abs(rollRequest.modifier)}` : ''}
                </div>
              </>
            ) : displayMode === 'custom' && customFormula ? (
              <>
                <div className="font-display text-lg leading-none text-white uppercase truncate">{displaySubtitle || 'Rolagem'}</div>
                <div className="text-[10px] font-mono text-white/50 mt-1">{customFormula}</div>
              </>
            ) : (
              <div className="text-[11px] font-mono text-white/40 leading-snug">Use o botão Rolar em uma perícia para iniciar.</div>
            )}
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto scrollbar-hide">
          {displayMode === 'skill' ? (
            <>
              {/* Dados do teste */}
              <div
                ref={diceShakeRef}
                data-alone={isRolling && lockedAttribute ? '' : undefined}
                className="dice-button-container relative grid grid-cols-[1fr_auto_1fr] items-center gap-2 mb-3"
              >
                {dieCard(
                  'attribute',
                  rollRequest ? facesDe('attribute') : 6,
                  displayRolls[0],
                  trocas.attribute ? TROCA[trocas.attribute.origem].cor : ATTRIBUTE_COLOR,
                  trocas.attribute ? TROCA[trocas.attribute.origem].nome : 'Atributo',
                  rollRequest?.attributeLabel || '—',
                )}
                <span className="font-display text-2xl text-white/30 -mt-8" data-reel-role="dim">+</span>
                {dieCard(
                  'training',
                  rollRequest ? facesDe('training') : 6,
                  displayRolls[1],
                  trocas.training ? TROCA[trocas.training.origem].cor : TRAINING_COLOR,
                  trocas.training ? TROCA[trocas.training.origem].nome : rollRequest?.segundoDado ?? 'Perícia',
                  rollRequest?.trainingLabel || '—',
                )}
              </div>

              {/* Dados extras escolhidos no menu da perícia (rolam junto com o teste) */}
              {shownBonusSides.length > 0 && (
                <div className="flex flex-wrap items-center justify-center gap-1.5 mb-3">
                  {shownBonusSides.map((sides, i) => {
                    const value = isRolling ? Math.floor(Math.random() * sides) + 1 : bonusDice[i]?.value;
                    const annulled = !isRolling && value !== undefined && isAnnulled(value, annulPavor);
                    return (
                      <div key={i} className="flex flex-col items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() => bonusDice[i] && rerrolarBonus(bonusDice[i])}
                          disabled={isBusy || prontidao === 'off'}
                          aria-label={`Dado bônus d${sides}: ${value ?? 'rolando'}`}
                          className="relative w-11 h-11 bg-black border overflow-hidden disabled:cursor-default"
                          style={{ borderColor: BONUS_COLOR, boxShadow: isRolling ? `0 0 10px ${BONUS_COLOR}aa` : `inset 0 0 10px ${BONUS_COLOR}33` }}
                        >
                          <div className={`annul-fx absolute inset-0 ${annulled ? 'is-annulled' : ''}`}>
                            <HoloDie sides={sides} label={value ?? '–'} rolling={isRolling} color={BONUS_COLOR} opacity={1.6} className="absolute inset-0" />
                          </div>
                          {annulled && <AnnulSlash />}
                        </button>
                        <span className="text-[9px] font-mono font-bold" style={{ color: BONUS_COLOR }}>
                          {!isRolling && bonusDice[i]?.naRa ? 'RA ' : ''}+d{sides}
                        </span>
                        {!isRolling && bonusDice[i] && ajusteAnalise(bonusDice[i].id, bonusDice[i].value, sides)}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Dado de Pavor: anula os dados com valor menor que o dele */}
              {rollRequest?.pavorDie && (
                <div
                  className="pavor-row flex items-center gap-2 mb-3 border p-1.5 transition-colors duration-500"
                  style={{
                    borderColor: pavorEmbraced ? `${BONUS_COLOR}88` : pavorOvercome ? '#52525b' : '#450a0a',
                    backgroundColor: pavorEmbraced ? `${BONUS_COLOR}14` : 'rgba(69,10,10,0.2)',
                  }}
                >
                  <button
                    type="button"
                    onClick={() => canClickPavor && canEmbracePavor && setConfirmingEmbrace(true)}
                    disabled={!canClickPavor || !canEmbracePavor}
                    title={
                      !canClickPavor
                        ? undefined
                        : canEmbracePavor
                          ? 'Abraçar o Pavor: gastar 5 de Determinação para somar este dado ao teste'
                          : 'Abraçar o Pavor exige 5 de Determinação'
                    }
                    className={`pavor-die relative w-12 h-12 shrink-0 bg-black border overflow-hidden transition-shadow ${
                      canClickPavor && canEmbracePavor ? 'cursor-pointer hover:shadow-[0_0_14px_rgba(245,158,11,0.6)]' : 'cursor-default'
                    }`}
                    style={{
                      borderColor: pavorEmbraced ? BONUS_COLOR : PAVOR_COLOR,
                      boxShadow: isRolling ? `0 0 12px ${PAVOR_COLOR}` : `inset 0 0 14px ${pavorEmbraced ? BONUS_COLOR : PAVOR_COLOR}aa`,
                    }}
                  >
                    <HoloDie
                      sides={rollRequest.pavorDie}
                      label={isRolling ? Math.floor(Math.random() * rollRequest.pavorDie) + 1 : pavorValue ?? '–'}
                      rolling={isRolling}
                      color={pavorEmbraced ? BONUS_COLOR : PAVOR_COLOR}
                      opacity={2.4}
                      labelFontFamily={INSANITY_DIE_FONT}
                      className="absolute inset-0"
                    />
                  </button>
                  <div className="leading-tight min-w-0 flex-1">
                    <div
                      className="text-[10px] font-bold uppercase tracking-widest"
                      style={{ color: pavorEmbraced ? BONUS_COLOR : pavorOvercome ? '#a1a1aa' : 'rgba(248,113,113,0.8)' }}
                    >
                      {pavorEmbraced ? 'Pavor abraçado' : pavorOvercome ? 'Pavor vencido' : `Pavor · d${rollRequest.pavorDie}`}
                    </div>
                    {confirmingEmbrace && canClickPavor ? (
                      <div className="mt-0.5">
                        <div className="text-[10px] font-mono text-white/70">Gastar 5 de Determinação para abraçar o pavor?</div>
                        <div className="flex flex-wrap gap-1 mt-1">
                          <button
                            type="button"
                            onClick={embracePavor}
                            className="h-5 px-1.5 text-[10px] font-bold uppercase text-black hover:brightness-110"
                            style={{ backgroundColor: BONUS_COLOR }}
                          >
                            Abraçar
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmingEmbrace(false)}
                            className="h-5 px-1.5 text-[10px] font-bold uppercase border border-white/20 text-white/60 hover:text-white hover:border-white/40"
                          >
                            Cancelar
                          </button>
                        </div>
                      </div>
                    ) : (
                    <div className="text-[10px] font-mono text-white/40">
                      {isRolling || pavorValue === null
                        ? 'rolando…'
                        : pavorEmbraced
                          ? `+${pavorValue} somado ao teste (−5 Determinação)`
                          : pavorOvercome
                            ? 'tirou 1: o efeito de medo termina'
                            : canClickPavor
                              ? `anula dados abaixo de ${pavorValue} · clique para abraçar`
                              : `anula dados abaixo de ${pavorValue}`}
                    </div>
                    )}
                  </div>
                </div>
              )}
            </>
          ) : (
            /* Rolagem livre / dano: um chip por dado */
            <div className="dice-button-container flex flex-wrap justify-center gap-1.5 mb-3 min-h-[44px]">
              {displayRolls.map((roll, i) => (
                <span
                  key={i}
                  className={`w-10 h-10 border-2 border-primary bg-black flex items-center justify-center font-mono font-bold text-sm ${isRolling ? 'animate-pulse text-primary/60' : 'text-white shadow-[inset_0_0_10px_rgba(255,23,68,0.35)]'}`}
                >
                  {roll}
                </span>
              ))}
            </div>
          )}

          {/* Sangue fervente: cada dado no máximo volta para a mão do jogador, um por um */}
          {comFervura && (
            <div className="mb-3 flex flex-wrap items-center justify-center gap-x-2 gap-y-1.5">
              {fervidos.map((die) => (
                <span key={die.id} className="fervura-saiu" style={{ opacity: hasSkillResult && isAnnulled(die.valor, annulPavor) ? 0.3 : 1 }}>
                  <DadoCarta faces={die.faces} valor={die.valor} />
                </span>
              ))}
              {aFerver.map((die) => {
                const girando = fervendoAgora === die.chave;
                return (
                  <button
                    key={`${die.chave}-${die.valores.length}`}
                    type="button"
                    className="fervura-dado"
                    disabled={isBusy || !!fervendoAgora}
                    onClick={() => rolarFervura(die, podemFerver.indexOf(die))}
                    aria-label={`O d${die.faces} ferveu: rolar de novo`}
                  >
                    <DadoCarta faces={die.faces} valor={girando ? rolagemFervura.mostrados?.[0] ?? '?' : '?'} rolando={girando} />
                  </button>
                );
              })}
              {aFerver.length > 0 && (
                <span className="basis-full text-center font-display text-lg leading-none text-[#f0b283]">
                  Ferveu! Toque para rolar
                </span>
              )}
            </div>
          )}

          {/* Total */}
          <div className="relative flex flex-col items-center justify-center border-y border-primary/30 py-2 mb-3">
            <div className="text-[9px] font-mono uppercase tracking-[0.35em] text-white/40">Total</div>
            <div className="font-display text-5xl leading-none text-white drop-shadow-[0_0_14px_rgba(255,23,68,0.8)] min-h-[48px] flex items-center">
              {isRolling && lockedAttribute && displayRolls[0] !== undefined ? (
                // metade do resultado já saiu: o que falta é o "?"
                <span className="flex items-baseline gap-2">
                  <span>{displayRolls[0]}</span>
                  <span className="text-white/40">+</span>
                  <span className="text-primary animate-pulse">?</span>
                </span>
              ) : isBusy ? (
                <span className="text-primary/70 animate-pulse">…</span>
              ) : shownTotal === null ? (
                <span className="text-white/20">—</span>
              ) : (
                <span className="relative inline-block">
                  <span ref={totalRef} className="inline-block">{shownTotal}</span>
                  <span className="total-underline absolute -left-3 -right-3 -bottom-1.5 h-px bg-purple-300 origin-center opacity-0 pointer-events-none" style={{ transform: 'scaleX(0)' }} />
                  <span className="total-strike absolute -left-2 -right-2 top-1/2 h-[2px] bg-red-500 origin-left opacity-0 pointer-events-none" style={{ transform: 'scaleX(0)' }} />
                </span>
              )}
            </div>
            {!isBusy && shownTotal !== null && displayMode === 'skill' && (
              <div className="text-[10px] font-mono text-white/50 mt-1">
                {[displayRolls[0], displayRolls[1], ...bonusDice.filter((die) => !die.naRa).map((die) => die.value), ...fervidos.map((die) => die.valor)].map((v, i) => (
                  <span key={i}>
                    {i > 0 && ' + '}
                    {isAnnulled(v, annulPavor) ? <s className="text-red-500/80">{v}</s> : v}
                  </span>
                ))}
                {pavorEmbraced && pavorValue !== null && (
                  <span style={{ color: BONUS_COLOR }}> + {pavorValue} pavor</span>
                )}
                {rollRequest?.modifier ? ` ${rollRequest.modifier > 0 ? '+' : '−'} ${Math.abs(rollRequest.modifier)}` : ''}
                {bonusRa > 0 && <span style={{ color: BONUS_COLOR }}> · RA +{bonusRa}</span>}
              </div>
            )}
          </div>

          {/* Ferramentas do perfil psicológico */}
          {displayMode === 'skill' && hasSkillResult && !isBusy && (executorTools || analysisTools || prontidaoTools) && (
            <div className="profile-tools mb-3 space-y-1.5">
              {executorTools && (
                <div className="flex flex-wrap items-center gap-1">
                  <button
                    type="button"
                    onClick={markFailure}
                    disabled={failMarkedRollId === rollRequest!.id}
                    className="flex-1 min-w-[7rem] h-6 px-1.5 text-[10px] font-bold uppercase border disabled:opacity-40"
                    style={{ borderColor: PROFILES.executor.color, color: PROFILES.executor.color }}
                    title="Falhou no teste: preenche a barra de ímpeto"
                  >
                    {failMarkedRollId === rollRequest!.id ? 'Ímpeto preenchido' : `Falhou · +${executorTools.failAmount} ímpeto`}
                  </button>
                  {executorTools.postRollDice?.map(({ cost, sides }) => (
                    <button
                      key={sides}
                      type="button"
                      onClick={() => addImpetoDie(cost, sides)}
                      disabled={executorTools.impeto < cost}
                      className="h-6 px-1.5 text-[10px] font-mono font-bold text-black disabled:opacity-30"
                      style={{ backgroundColor: PROFILES.executor.color }}
                      title={`Ímpeto controlado: apaga ${cost} espaço(s) e soma 1d${sides} a este teste`}
                    >
                      −{cost} · +1d{sides}
                    </button>
                  ))}
                  {executorTools.podeSomarNaRa &&
                    executorTools.postRollDice?.map(({ cost, sides }) => (
                      <button
                        key={`ra-${sides}`}
                        type="button"
                        onClick={() => addImpetoDie(cost, sides, true)}
                        disabled={executorTools.impeto < cost}
                        className="h-6 px-1.5 text-[10px] font-mono font-bold border disabled:opacity-30"
                        style={{ borderColor: PROFILES.executor.color, color: PROFILES.executor.color }}
                        title={`Ímpeto controlado: apaga ${cost} espaço(s) e soma 1d${sides} na RA deste teste, em vez do total`}
                      >
                        −{cost} · RA +1d{sides}
                      </button>
                    ))}
                </div>
              )}
              {analysisTools && (
                <div className="text-[10px] font-mono text-center" style={{ color: PROFILES.analista.color }}>
                  {analysisTools.markers > 0
                    ? `${analysisTools.markers} marcador(es) · gaste nos botões dos dados`
                    : 'Sem marcadores de análise'}
                </div>
              )}
              {prontidaoTools && (
                <div className="space-y-1">
                  <div className="flex items-center gap-1">
                    {prontidao === 'off' && prontidaoTools.usada ? (
                      <button
                        type="button"
                        onClick={prontidaoTools.onNovaRodada}
                        className="flex-1 h-6 px-1.5 text-[10px] font-bold uppercase border border-white/30 text-white/70 hover:text-white"
                        title="Prontidão vale uma vez por rodada. Toque quando a rodada virar"
                      >
                        Prontidão usada · nova rodada
                      </button>
                    ) : prontidao === 'off' ? (
                      <button
                        type="button"
                        onClick={() => {
                          setProntidaoUsed([]);
                          setProntidaoHint(null);
                          setProntidao('armed');
                        }}
                        disabled={!prontidaoTools.canPay}
                        className="flex-1 h-6 px-1.5 text-[10px] font-bold uppercase border disabled:opacity-40"
                        style={{ borderColor: PROFILES.vigilante.color, color: PROFILES.vigilante.color }}
                        title={prontidaoTools.canPay ? 'Prontidão: gaste 2 PD para re-rolar dados deste teste' : 'Prontidão exige 2 PD'}
                      >
                        Prontidão · {PRONTIDAO_COST} PD
                      </button>
                    ) : (
                      <>
                        <span className="flex-1 text-[10px] font-mono" style={{ color: PROFILES.vigilante.color }}>
                          {prontidao === 'armed' ? 'Escolha o dado para re-rolar' : 'Escolha outro dado ou conclua'}
                        </span>
                        <button
                          type="button"
                          onClick={() => setProntidao('off')}
                          className="h-6 px-1.5 text-[10px] font-bold uppercase border border-white/20 text-white/60 hover:text-white"
                        >
                          {prontidao === 'armed' ? 'Cancelar' : 'Concluir'}
                        </button>
                      </>
                    )}
                  </div>
                  {prontidaoHint && <div className="text-[10px] font-mono text-white/50">{prontidaoHint}</div>}
                </div>
              )}
            </div>
          )}

          {/* Resultado especial (Crítico, Desastre) */}
          {displayMessage && (
            <div
              className={`result-message mb-3 flex items-center gap-2 text-center font-display text-lg uppercase leading-tight tracking-[0.12em] ${
                criticalInterferencePhase === 'interference'
                  ? 'text-purple-200'
                  : disasterPhase === 'collapse'
                    ? 'text-red-300'
                    : 'text-red-200'
              }`}
            >
              <span className="h-px flex-1 min-w-3 bg-current opacity-40" />
              <span className="min-w-0 break-words">{displayMessage}</span>
              <span className="h-px flex-1 min-w-3 bg-current opacity-40" />
            </div>
          )}

          {displayMode === 'skill' && hasSkillResult && !isRolling && displayFlash !== 'fail' && lastAttackWeapon?.weaponAttack && (
            <div className="mb-3 space-y-1.5">
              {isCritical && lastAttackWeapon.weaponAttack.trespassante && (
                <div className="text-center text-[10px] font-bold uppercase tracking-widest text-purple-300">
                  Trespassante: crítico dá um ataque extra
                </div>
              )}
              <div className="flex gap-1.5">
                <button
                  onClick={() => rollWeaponDamage(false)}
                  className="flex-1 py-2 bg-primary hover:bg-primary/80 text-black font-display text-lg uppercase leading-none transition-all shadow-[0_0_14px_rgba(255,23,68,0.5)]"
                >
                  Dano · RA {lastAttackWeapon.weaponAttack.damageBonus >= 0 ? '+' : '−'} {Math.abs(lastAttackWeapon.weaponAttack.damageBonus)}
                </button>
                {lastAttackWeapon.weaponAttack.automatic && (
                  <button
                    onClick={() => rollWeaponDamage(true)}
                    title="Rajada: dois testes de ataque, o dano soma a RB (menor dado) em vez da RA"
                    className="flex-1 py-2 border-2 border-primary text-primary hover:bg-primary/15 font-display text-lg uppercase leading-none transition-all"
                  >
                    Rajada · RB
                  </button>
                )}
              </div>
            </div>
          )}

          {displayMode === 'skill' && hasSkillResult && !isRolling && (
            <div className="text-center text-[9px] font-mono text-white/30 uppercase tracking-widest">
              Clique em um dado para re-rolar
            </div>
          )}
          </div>
        </div>
      </div>

      {/* ================= ROLAGEM CUSTOMIZADA ================= */}
      <div className="relative overflow-hidden border-2 border-primary bg-black p-4">
        <div className="relative">
          <h3 className="font-display text-2xl leading-[0.75] text-primary uppercase mb-4">Rolagem Livre</h3>

          <div className="flex items-center justify-between gap-3 mb-3">
            <span className="text-[10px] font-mono uppercase tracking-widest text-white/50">Quantidade</span>
            <div className="flex items-center border-2 border-primary">
              <button
                onClick={() => setNumDice((n) => Math.max(1, n - 1))}
                disabled={numDice <= 1}
                className="w-8 h-8 text-primary font-bold hover:bg-primary/20 disabled:opacity-30"
                aria-label="Menos dados"
              >
                −
              </button>
              <span className="w-10 text-center font-mono font-bold text-white">{numDice}</span>
              <button
                onClick={() => setNumDice((n) => Math.min(maxDice, n + 1))}
                disabled={numDice >= maxDice}
                className="w-8 h-8 text-primary font-bold hover:bg-primary/20 disabled:opacity-30"
                aria-label="Mais dados"
              >
                +
              </button>
            </div>
          </div>

          <div className="grid grid-cols-6 gap-1 mb-4">
            {diceTypes.map((type) => (
              <button
                key={type}
                onClick={() => setDiceType(type)}
                className={`relative h-10 border-2 font-mono text-[11px] font-bold transition-all ${
                  diceType === type
                    ? 'bg-primary border-primary text-black shadow-[0_0_12px_rgba(255,23,68,0.6)]'
                    : 'border-primary/40 text-primary hover:border-primary hover:bg-primary/10'
                }`}
              >
                d{type}
              </button>
            ))}
          </div>

          <button
            onClick={rollCustomDice}
            disabled={isRolling}
            className="group w-full h-12 flex items-center justify-center gap-2 bg-primary hover:bg-primary/85 disabled:bg-primary/30 text-black font-display text-xl uppercase leading-none transition-all active:scale-[0.98] shadow-[0_0_16px_rgba(255,23,68,0.45)]"
          >
            <Dice6 size={20} className={isRolling ? 'animate-spin' : 'transition-transform group-hover:rotate-90'} />
            {isRolling ? 'Rolando…' : `Rolar ${numDice}d${diceType}`}
          </button>
        </div>
      </div>

      {/* ================= HISTÓRICO ================= */}
      {history.length > 0 && (
        <div className="border-2 border-primary bg-black p-4">
          <div className="flex items-center justify-between gap-2 mb-3">
            <h3 className="font-display text-2xl leading-[0.75] text-primary uppercase">Histórico</h3>
            <button
              onClick={() => setShowCriticalModal(true)}
              className="h-6 px-1.5 shrink-0 border border-yellow-500/70 text-yellow-400 hover:bg-yellow-500/10 text-[10px] font-mono font-bold uppercase transition-colors"
              title="Histórico de Interferências (d20)"
            >
              d20
            </button>
          </div>

          <div ref={historyListRef} className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
            {history.map((roll, idx) => (
              <div
                key={`${roll.timestamp}-${idx}`}
                className={`flex items-stretch border ${idx === 0 ? 'border-primary bg-primary/5' : 'border-primary/30'} transition-colors`}
              >
                <div className="w-14 shrink-0 flex items-center justify-center border-r border-primary/30 font-display text-2xl leading-none text-white">
                  {roll.total}
                </div>
                <div className="flex-1 min-w-0 px-2 py-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-mono font-bold text-primary truncate">{roll.formula}</span>
                    <span className="text-[9px] font-mono text-white/30 shrink-0">{roll.timestamp}</span>
                  </div>
                  <div className="flex flex-wrap gap-1 mt-1">
                    {roll.rolls.map((r, i) => (
                      <span
                        key={i}
                        className={`min-w-[20px] h-5 px-1 flex items-center justify-center text-[10px] font-mono font-bold border ${
                          r < 0 ? 'border-primary bg-primary text-black' : 'border-white/20 text-white/80'
                        }`}
                      >
                        {r}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ================= INTERFERÊNCIAS (d20) ================= */}
      {showCriticalModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4" onClick={() => setShowCriticalModal(false)}>
          <div className="w-full max-w-md bg-black border-2 border-yellow-500 shadow-[0_0_30px_rgba(234,179,8,0.25)]" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between px-4 py-3 border-b-2 border-yellow-500 bg-yellow-500/10">
              <h3 className="font-display text-2xl leading-none text-yellow-400 uppercase">Interferências (d20)</h3>
              <button
                onClick={() => setShowCriticalModal(false)}
                className="h-7 px-2 border border-yellow-500 text-yellow-400 hover:bg-yellow-500 hover:text-black text-[10px] font-mono font-bold uppercase"
              >
                Fechar
              </button>
            </div>
            <div className="p-4 max-h-[60vh] overflow-y-auto">
              {criticalHistory.length === 0 ? (
                <div className="text-xs font-mono text-white/40">Nenhuma interferência registrada ainda.</div>
              ) : (
                <div className="grid grid-cols-3 gap-2">
                  {criticalHistory.map((c, i) => {
                    const tone = c.value >= 20 ? '#c084fc' : c.value === 1 ? '#ef4444' : '#eab308';
                    return (
                      <div key={i} className="border-2 bg-black flex flex-col items-center py-2" style={{ borderColor: tone }}>
                        <span className="font-display text-3xl leading-none" style={{ color: tone }}>{c.value}</span>
                        <span className="text-[9px] font-mono text-white/40 mt-1">{c.timestamp}</span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
