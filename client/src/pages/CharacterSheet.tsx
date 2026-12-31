import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Settings, X, BookOpen, Settings2, Trash2 } from 'lucide-react';
import anime from 'animejs';
import AttributeHexagon from '@/components/AttributeHexagon';
import SkillsList from '@/components/SkillsList';
import DiceRoller from '@/components/DiceRoller';
import VitalStats from '@/components/VitalStats';
import Pericias from '@/components/Pericias';
import NeuralProfile from '@/components/NeuralProfile';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import InventoryPanel from '@/components/InventoryPanel';
import InsanityPanel from '@/components/InsanityPanel';
import RitualsPanel from '@/components/RitualsPanel';
import ConjurationOverlay from '@/components/ConjurationOverlay';
import SaveLoad from '@/components/SaveLoad';
import CharacterManager from '@/components/CharacterManager';
import IdentityHeader from '@/components/IdentityHeader';
import CartasEscolha, { gruposPerfil, gruposTreino, gruposVocacao } from '@/components/levelup/CartasEscolha';
import AberturaNivel, { ESPERA_ABERTURA, type Abertura } from '@/components/levelup/AberturaNivel';
import LevelUpDock from '@/components/levelup/LevelUpDock';
import MomentoNivel, { type Momento } from '@/components/levelup/MomentoNivel';
import { AnimatePresence } from 'framer-motion';
import { useLevelUp, type Etapa, type Secao } from '@/components/levelup/useLevelUp';
import { PERICIA_IDS, findPericiaDefinition } from '@/data/pericias';
import { buildPericias, createDefaultPericias, getPericiaDie, isPericiaTrained, makePericiaEntry, matchPericiaName } from '@/utils/pericias';
import SkillCardPicker from '@/components/SkillCardPicker';
import type { DiceProfileTools, TrocaDeDado } from '@/components/DiceRoller';
import type { SangueNaFicha } from '@/components/CartaSangue';
import type { MorteNaFicha } from '@/components/CartaMorte';
import type { ConhecimentoNaFicha } from '@/components/CartaConhecimento';
import type { EnergiaNaFicha } from '@/components/CartaEnergia';
import NoEscuro from '@/components/NoEscuro';
import type { TesteNaMesa } from '@/components/PecasPoder';
import { PROFILES, RANK_LABELS, findProfileAbility, type AbilityRank, type ProfileAbility, type ProfileId } from '@/data/profiles';
import {
  PRONTIDAO_COST,
  abilityToSkillFields,
  boostedAttributeDie,
  createProfileState,
  fillImpeto,
  gainAnalysis,
  getAbilityRank,
  getCoreRank,
  impetoDiceOptions,
  impetoPerFailure,
  normalizeProfile,
  spendAnalysisOnTest,
  analysisStep,
  applyPericiaSteps,
  markUsed,
  retaliate,
  startNewRound,
  wasUsed,
  spendImpeto,
  startNewScene,
  swapCoreSkill,
  type ProfileState,
} from '@/utils/profiles';
import PavorGradient from '@/components/PavorGradient';
import SanityTestDialog from '@/components/SanityTestDialog';
import {
  DEFAULT_PAVOR_DIE,
  endInvestigation,
  failWithEmptyReserve,
  forceLimit,
  gradeInfo,
  formatDice,
  longRest,
  normalizeSanity,
  recoverOne,
  setGrade,
  spendBet,
  startSanityScene,
  type SanityDice,
  type SanityState,
} from '@/utils/sanity';
import { runPavorWave } from '@/utils/pavorWave';
import type { Card, HandGrade, SpellEffect } from '@/utils/pokerLogic';
import {
  applyDamage,
  applyHealing,
  normalizeVitality,
  setCurrentHp,
  setMaxHp,
  type VitalityState,
} from '@/utils/vitality';
import { armorSummary, legacyProtectionToArmor, restoreArmorPoint, spendArmorPoint } from '@/utils/armor';
import type { VitalityHandlers } from '@/components/VitalityTracker';
import { normalizeMainContainer, type MainContainer } from '@/components/equipment/containers';
import { dropLegacyItemArt, legacyVestToClothing, pocketItemToBag } from '@/utils/items';
import { normalizeNotebook } from '@/utils/notebook';
import { NO_AMMO_MESSAGE, canFire, getAmmoStock, lowerAmmo, raiseAmmo } from '@/utils/ammo';
import { normalizeRiqueza } from '@/utils/riqueza';
import { normalizeNivel, patamarDoNivel } from '@/utils/nivel';
import {
  comPerito,
  efeitoPerito,
  normalizeVocacao,
  syncCartaVocacao,
  vocacaoDaCarta,
  vocacaoToSkillFields,
} from '@/utils/vocacoes';
import {
  createProgressao,
  limitarRecursos,
  normalizeProgressao,
  sincronizarBonusVocacao,
  type Progressao,
} from '@/utils/levelUp';
import { aprenderPoder, createNex, normalizeNex, esquecerPoder, poderDaCarta, recuarNex, sincronizarBonusNex, subirNex, syncCartasNex, type NexState } from '@/utils/nex';
import {
  ARMA_DE_SANGUE_DANO, CUSTO_MOLDAR, createSangue, custoDaPresa, estaFervendo, moldar, normalizeSangue, secarSangue, temPoder,
  type SangueState,
} from '@/utils/sangue';
import { createEnergia, fimDeCenaEnergia, normalizeEnergia, trocarNumero, type EnergiaState } from '@/utils/energia';
import { DADO_DO_SURTO, createMorte, fimDeCenaMorte, normalizeMorte, passarRodadaMorte, surtar, usarGuardado, type MorteState } from '@/utils/morte';
import {
  CUSTO_SENSITIVO, DADO_DA_VISAO, createConhecimento, dadoDeAtributo, fimDeCenaConhecimento, normalizeConhecimento, passarRodadaConhecimento,
  type ConhecimentoState,
} from '@/utils/conhecimento';
import { NIVEL_MAX, NIVEL_MIN } from '@/data/patamares';
import type { VocacaoId } from '@/data/vocacoes';
import { CATEGORIA_INICIAL, type Preco } from '@/data/riqueza';
import { subirPasso } from '@/utils/perseguicao';
import { cenaNome, criarCena, normalizeCena, type Cena, type CenaTipo, type ResultadoTeste } from '@/utils/cena';
import { normalizeRelacoes, tomarDadosPendentes, type Relacao } from '@/utils/relacoes';
import { OUTSIDE_BAG_BLOCK, equipWeaponInHand } from '@/utils/equipment';
import {
  INSANITY_DIE_FONT,
  SEM_PASSOS,
  aplicarPassos,
  getAttributeStep,
  legacyAttributeValueToDie,
  rollDie,
  shiftAttributeDie,
  shiftPericiaDie,
  type PassosTeste,
} from '@/utils/dice';
import { toast } from 'sonner';
import {
  createWeapon,
  getAttackModifier,
  getCriticalThreshold,
  getWeaponAttackInfo,
  normalizeWeapon,
  toggleWeaponEquipped,
  type Weapon,
  type WeaponAttackInfo,
  type WeaponTag,
} from '@/utils/weapons';
import {
  detectAttributeScale,
  fetchCloudCharacter,
  saveCloudCharacter,
  serializeCharacter,
  type CloudCharacter,
} from '@/utils/characterPersistence';

/**
 * Dark Occult Minimalism - Ficha de RPG Daggerheart
 * 
 * Estrutura:
 * - Topo: Nome do personagem
 * - Abaixo do nome: Vitals + cérebro do perfil
 * - Coluna esquerda: Atributos em hexágonos vermelhos
 * - Centro: Habilidades com scroll fixo, Expertises abaixo com scroll
 * - Direita: Rolagem de dados + Menu retrátil (Inventário/Equipamentos)
 */

interface Skill {
  id: string;
  name: string;
  origin: string;
  cost: string;
  effect: string;
  catalogId?: string; // habilidade de perfil do catálogo (data/profiles.ts)
  rank?: AbilityRank;
}

// Perícias são fixas (catálogo em data/pericias.ts); só o treino muda
interface Pericia {
  id: string;
  name: string;
  training: number; // faces do dado da perícia (4 = destreinado … 12)
  field?: string; // Aptidão / Ofício: campo escolhido (um só)
}

interface InventoryItem {
  id: string;
  name: string;
  description: string;
  type: 'common' | 'dead_weight' | 'backpack' | 'quick_draw' | 'weapon' | 'protection';
  shape: boolean[][];
  rotation: 0 | 90 | 180 | 270;
  containerId: string | 'main' | 'pocket' | 'unassigned';
  position: { x: number, y: number } | null;
  panelPosition?: { x: number, y: number };
  gridSize?: { cols: number, rows: number };
  armor?: import('@/utils/armor').ArmorStats;
  armorSpent?: number;
  tags?: WeaponTag[];
  hasExtraEffect?: boolean;
  extraEffect?: string;
  /** Arte do item (recorte de papel em public/itens/). */
  icon?: string;
  /** Item do catálogo de onde veio (data/items.ts). */
  catalogId?: string;
  /** Slot do corpo onde o item está em uso (vestimenta, ferramenta, acessório). */
  equippedSlot?: string;
  /** Posição na mochila livre: centro em unidades de célula e ângulo em graus. */
  freePosition?: { x: number; y: number; angle: number };
  /** Deixado fora da mochila (zona "Fora da mochila" da mochila livre). */
  outsideBag?: boolean;
  /** Preço preenchido pelo jogador (0 = nulo, 1–6 = I a VI); ausente = não preenchido. */
  preco?: Preco;
  /** Munição: passos que este pacote perdeu e se acabou (utils/ammo). */
  ammoWear?: number;
  ammoEmpty?: boolean;
}

interface DamageRollRequest {
  id: number;
  weaponName: string;
  diceCount: number;
  diceType: number;
  modifier: number;
}

interface Insanity {
  id: string;
  name: string;
  description: string;
  type: 'fobia' | 'mania' | 'surto';
  compulsoes?: number;
}


// Dado de Pavor: enquanto ativo, rola junto nos testes e anula os dados menores que ele.
// Normalmente d6 (o mestre pode dar maior). Só um Dado de Pavor por cena: `sceneUsed`
// marca que a cena já deu o seu, e só a nova cena libera outro.
// Cor principal da ficha durante o Pavor (acompanha o tema em index.css)
const PAVOR_THEME_COLOR = '#8d7dca';

interface Pavor {
  active: boolean;
  source: 'fobia' | 'insanidade' | 'sanidade';
  die?: number; // faces (fichas antigas não têm: fobia d6, insanidade d6)
  sceneUsed?: boolean;
}

type AttributeKey = 'físico' | 'mental' | 'emoção';

interface ParanormalPower {
  id: string;
  name: string;
  description: string;
}

type RitualType = 'dano' | 'aflicao' | 'suporte';

interface RitualVersion {
  name: string;
  circle: string;
  cost: string;
  duration: string;
  resistance: number;
  type: RitualType;
  description: string;
  retained: boolean;
}

interface Ritual {
  id: string;
  versions: RitualVersion[];
  activeVersion: number;
  slotIndex?: number;
}

interface PokerConjureState {
  ritualId: string;
  turn: 1 | 2 | 3;
  phase: 'draw' | 'discard_roll' | 'discard_select' | 'omen_select' | 'decision' | 'showdown' | 'resolved' | 'immediate_showdown';
  deck: Card[];
  hand: Card[];
  discardLimit: number;
  selectedCards: string[]; // card IDs
  handGrade?: HandGrade;
  spellEffect?: SpellEffect;
  targetDT?: number;
}

interface LoadedRitual extends Partial<Omit<Ritual, 'versions'>> {
  name?: string;
  circle?: string;
  cost?: string;
  duration?: string;
  resistance?: number;
  type?: RitualType;
  description?: string;
  retained?: boolean;
  versions?: Array<Partial<RitualVersion>>;
}

interface CharacterData {
  name: string;
  /** Nível, 1 a 10; o patamar sai dele (utils/nivel). */
  nivel: number;
  /** Escolhas da criação e de cada level up, para desfazer (utils/levelUp). */
  progressao: Progressao;
  /** Exposição paranormal, os poderes de cada marco e o que somou nos máximos (utils/nex). */
  nex: NexState;
  /** Habilidades de Sangue em jogo: dados na mesa, arma moldada e presa (utils/sangue). */
  sangue: SangueState;
  /** Habilidades de Morte em jogo: o que foi adiado, o dado guardado e o surto (utils/morte). */
  morte: MorteState;
  /** Habilidades de Conhecimento em jogo: o dado previsto, os olhos fechados e a pergunta (utils/conhecimento). */
  conhecimento: ConhecimentoState;
  /** Habilidades de Energia em jogo: o número da sorte e o jokenpô (utils/energia). */
  energia: EnergiaState;
  /** Id da vocação ('' = nenhuma); a carta dela fica em `skills` (utils/vocacoes). */
  vocation: VocacaoId | '';
  /** Atributo do Focado ou perícia do Perito. */
  vocacaoEscolha: string;
  /** Texto livre até existir a lista de ocupações. */
  ocupacao: string;
  attributes: {
    físico: number;
    mental: number;
    emoção: number;
  };
  skills: Skill[];
  pericias: Pericia[];
  legacyPericias: Pericia[]; // perícias de fichas antigas sem equivalente na lista nova (só guardadas)
  hp: { current: number; max: number };
  sanity: { current: number; max: number };
  sanityReserve: SanityState; // Reserva de Sanidade e Grau de Insanidade (utils/sanity)
  inventory: InventoryItem[];
  mainContainer?: MainContainer;
  /** Inventário como mochila livre (padrão) ou no grid antigo. */
  inventoryMode?: 'livre' | 'grid';
  /** Caderno do investigador: anotações livres (até NOTEBOOK_MAX caracteres). */
  caderno: string;
  /** Categoria de riqueza, 1 a 7 (utils/riqueza). */
  riqueza: number;
  weapons: Weapon[];
  insanities: Insanity[];
  /** Relações com outras pessoas (utils/relacoes): grau, uso na missão e dado pendente. */
  relacoes: Relacao[];
  /** Cena em andamento (utils/cena): tipo e, na furtividade, os dados de esconderijo. */
  cena: Cena | null;
  paranormalPowers: ParanormalPower[];
  rituals: Ritual[];
  pavor: Pavor;
  injuryTestPending: boolean;
  profile: ProfileState; // perfil psicológico e recursos da cena (ímpeto, análise)
}

interface SkillRollRequest {
  id: number;
  periciaName: string;
  attributeLabel: string;
  trainingLabel: string;
  attributeValue: number;
  trainingDie: number;
  previsto?: number;
  segundoDado?: string;
  weaponName?: string;
  criticalThreshold?: number;
  weaponAttack?: WeaponAttackInfo;
  modifier?: number;
  pavorDie?: number | null;
  forceInterference?: 20 | 1;
  bonusDiceSides?: number[];
}

const ATTRIBUTE_KEYS: Array<keyof CharacterData['attributes']> = [
  'físico',
  'mental',
  'emoção',
];

const ATTRIBUTE_LABELS: Record<keyof CharacterData['attributes'], string> = {
  físico: 'Fisico',
  mental: 'Mental',
  emoção: 'Emocao',
};

// Fichas antigas usavam 6 atributos; cada um foi absorvido por um dos 3 atuais.
const LEGACY_ATTRIBUTE_MAP: Record<string, AttributeKey> = {
  força: 'físico',
  agilidade: 'físico',
  vigor: 'físico',
  inteligência: 'mental',
  presença: 'emoção',
  vontade: 'emoção',
};

const normalizeAttributeKey = (key: string | undefined): AttributeKey | undefined => {
  if (!key) return undefined;
  if (key in ATTRIBUTE_LABELS) return key as AttributeKey;
  return LEGACY_ATTRIBUTE_MAP[key];
};

const getTrainingLabelForDie = (trainingDie: number): string => `1d${trainingDie}`;


// Ficha em branco: estado inicial, "Nova ficha" e base para carregar fichas salvas
const createDefaultCharacter = (): CharacterData => ({
  name: 'Novo Personagem',
  nivel: NIVEL_MIN,
  progressao: createProgressao(),
  nex: createNex(),
  sangue: createSangue(),
  morte: createMorte(),
  conhecimento: createConhecimento(),
  energia: createEnergia(),
  vocation: '',
  vocacaoEscolha: '',
  ocupacao: '',
  attributes: { físico: 6, mental: 6, emoção: 6 },
  skills: [],
  pericias: createDefaultPericias(),
  legacyPericias: [],
  hp: { current: 20, max: 20 },
  sanity: { current: 10, max: 10 },
  sanityReserve: normalizeSanity(undefined),
  inventory: [],
  caderno: '',
  riqueza: CATEGORIA_INICIAL,
  weapons: [],
  insanities: [],
  relacoes: [],
  cena: null,
  paranormalPowers: [],
  rituals: [],
  pavor: { active: false, source: 'insanidade' },
  injuryTestPending: false,
  profile: createProfileState(),
});

/** Carta da vocação ou de um poder do NEX. */
const makeCarta = (fields: ReturnType<typeof vocacaoToSkillFields>): Skill => ({
  id: `${Date.now()}-${fields.catalogId}`,
  ...fields,
});

/** Os poderes aprendidos aparecem como cartas na área de habilidades. */
const comCartasNex = (ficha: CharacterData): CharacterData => ({
  ...ficha,
  skills: syncCartasNex(ficha.skills, ficha.nex, makeCarta),
});

const CURRENT_CHARACTER_KEY = 'odv_current_character_id';

const readStoredCharacterId = (): string | null => {
  try {
    return localStorage.getItem(CURRENT_CHARACTER_KEY);
  } catch {
    return null;
  }
};

// Estado da sincronização com o servidor:
// loading = buscando a ficha aberta; ready = auto-save liberado;
// load_failed / conflict = auto-save pausado para não sobrescrever a ficha salva.
type CloudSyncState = 'loading' | 'ready' | 'load_failed' | 'conflict';

export default function CharacterSheet() {
  const [pendingRoll, setPendingRoll] = useState<SkillRollRequest | null>(null);
  const [pendingDamageRoll, setPendingDamageRoll] = useState<DamageRollRequest | null>(null);
  const [delayedRoll, setDelayedRoll] = useState<SkillRollRequest | null>(null);
  const [delayedDamageRoll, setDelayedDamageRoll] = useState<DamageRollRequest | null>(null);
  const [openSidebar, setOpenSidebar] = useState<'inventory' | 'insanity' | 'rituals' | null>(null);
  const [pokerConjureState, setPokerConjureState] = useState<PokerConjureState | null>(null);
  const [suspendedConjurations, setSuspendedConjurations] = useState<Record<string, PokerConjureState>>({});
  const [lastConjuredEffect, setLastConjuredEffect] = useState<{ ritualId: string, effect: string, type: string } | null>(null);
  const [isConjurationOverlayOpen, setIsConjurationOverlayOpen] = useState(false);
  const [ritualResolveState, setRitualResolveState] = useState<
    | {
      ritualId: string;
      selectedAttribute?: keyof CharacterData['attributes'];
      selectedPericiaId?: string | null;
      isRolling?: boolean;
      rolls?: number[];
      total?: number;
      passed?: boolean;
      difficulty?: number;
    }
    | null
  >(null);
  const [showSettings, setShowSettings] = useState(false);
  const [autoSaveEnabled, setAutoSaveEnabled] = useState(() => {
    try {
      return localStorage.getItem('odv_auto_save_enabled') !== 'false';
    } catch {
      return true;
    }
  });

  const toggleAutoSave = () => {
    setAutoSaveEnabled(prev => {
      const next = !prev;
      try {
        localStorage.setItem('odv_auto_save_enabled', String(next));
      } catch { }
      return next;
    });
  };
  const diceRollerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (pendingRoll || pendingDamageRoll) {
      const isMobile = window.innerWidth < 768;
      
      if (isMobile) {
        setTimeout(() => {
          diceRollerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 100);
      }
      
      const delay = isMobile ? 600 : 0;
      const timer = setTimeout(() => {
        if (pendingRoll) setDelayedRoll(pendingRoll);
        if (pendingDamageRoll) setDelayedDamageRoll(pendingDamageRoll);
      }, delay);

      return () => clearTimeout(timer);
    }
  }, [pendingRoll, pendingDamageRoll]);

  const [initialCharacterId] = useState(readStoredCharacterId);
  const [characterId, setCharacterId] = useState<string | null>(initialCharacterId);
  const [cloudSync, setCloudSync] = useState<CloudSyncState>(initialCharacterId ? 'loading' : 'ready');
  const [isCloudSaving, setIsCloudSaving] = useState(false);
  const [lastCloudSave, setLastCloudSave] = useState<string | null>(null);
  const [isManagerOpen, setIsManagerOpen] = useState(false);
  const [character, setCharacter] = useState<CharacterData>(createDefaultCharacter);
  // Revisão da ficha no servidor (o servidor recusa salvar por cima de uma revisão mais nova)
  const revisionRef = useRef<number | null>(null);
  // JSON do último estado salvo: evita salvar de novo o que não mudou
  const lastSavedJsonRef = useRef<string | null>(null);

  const rememberCloud = (id: string, revision: number | null, updatedAt: string, savedJson: string) => {
    setCharacterId(id);
    setLastCloudSave(updatedAt);
    revisionRef.current = revision;
    lastSavedJsonRef.current = savedJson;
    try {
      localStorage.setItem(CURRENT_CHARACTER_KEY, id);
    } catch { /* ignore */ }
  };

  const forgetCloud = () => {
    setCharacterId(null);
    setLastCloudSave(null);
    revisionRef.current = null;
    lastSavedJsonRef.current = null;
    try {
      localStorage.removeItem(CURRENT_CHARACTER_KEY);
    } catch { /* ignore */ }
  };

  const handleConflict = (current: CloudCharacter) => {
    setCloudSync('conflict');
    toast.error('Esta ficha foi alterada em outro lugar (outra aba ou dispositivo).', {
      id: 'cloud-conflict',
      duration: Infinity,
      description: 'O auto-save foi pausado. Escolha qual versão fica.',
      action: {
        label: 'Carregar a salva',
        onClick: () => {
          handleLoadCharacter(current.data as any, current.id, current);
          setCloudSync('ready');
        },
      },
      cancel: {
        label: 'Manter a minha',
        onClick: () => {
          // A versão do servidor continua no histórico de cópias
          revisionRef.current = current.revision;
          setCloudSync('ready');
        },
      },
    });
  };

  /** Envia a ficha ao servidor. Retorna true se salvou. */
  const persistToCloud = async (
    payload: ReturnType<typeof serializeCharacter<CharacterData>>,
    json: string,
    mode: 'auto' | 'manual'
  ): Promise<boolean> => {
    const result = await saveCloudCharacter({
      id: characterId,
      name: payload.name,
      data: payload,
      revision: revisionRef.current,
    });
    switch (result.status) {
      case 'ok':
        rememberCloud(result.character.id, result.character.revision, result.character.updated_at, json);
        return true;
      case 'conflict':
        handleConflict(result.current);
        return false;
      case 'not_found':
        forgetCloud();
        toast.warning('Esta ficha não existe mais no servidor.', {
          description: 'Use "Salvar ficha" para salvá-la de novo.',
        });
        return false;
      case 'error':
        if (mode === 'manual') toast.error(`Erro ao salvar: ${result.message}`);
        else console.warn('[CharacterSheet] Auto-save falhou:', result.message);
        return false;
    }
  };

  // Ao abrir a página com uma ficha da nuvem selecionada, busca a ficha antes de liberar o auto-save
  useEffect(() => {
    if (!initialCharacterId) return;
    let cancelled = false;
    (async () => {
      const result = await fetchCloudCharacter(initialCharacterId);
      if (cancelled) return;
      if (result.status === 'ok') {
        handleLoadCharacter(result.character.data as any, result.character.id, result.character);
        setCloudSync('ready');
      } else if (result.status === 'not_found') {
        forgetCloud();
        setCloudSync('ready');
        toast.warning('A ficha que estava aberta não existe mais no servidor.');
      } else if (result.status === 'error') {
        setCloudSync('load_failed');
        toast.error('Não foi possível carregar a ficha da nuvem.', {
          id: 'cloud-load-failed',
          duration: Infinity,
          description: `${result.message}. O auto-save está pausado para não sobrescrever a ficha salva.`,
          action: { label: 'Tentar de novo', onClick: () => window.location.reload() },
        });
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Auto-save (2 s depois da última mudança), só com a ficha já carregada e se algo mudou
  useEffect(() => {
    if (!characterId || !autoSaveEnabled || cloudSync !== 'ready') return;
    const payload = serializeCharacter(character);
    const json = JSON.stringify(payload);
    if (json === lastSavedJsonRef.current) return;
    const timer = setTimeout(() => {
      void persistToCloud(payload, json, 'auto');
    }, 2000);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [character, characterId, autoSaveEnabled, cloudSync]);

  const handleSaveToCloud = async () => {
    if (cloudSync === 'loading') {
      toast.info('Aguarde a ficha terminar de carregar.');
      return;
    }
    if (cloudSync === 'load_failed') {
      toast.error('A ficha da nuvem não carregou; salvar agora apagaria a versão salva. Recarregue a página.');
      return;
    }
    if (cloudSync === 'conflict') {
      toast.error('Resolva o conflito primeiro: carregue a versão salva ou mantenha a sua.');
      return;
    }
    setIsCloudSaving(true);
    try {
      const isNew = !characterId;
      const payload = serializeCharacter(character);
      const saved = await persistToCloud(payload, JSON.stringify(payload), 'manual');
      if (saved) toast.success(isNew ? 'Ficha salva na nuvem.' : 'Ficha atualizada.');
    } finally {
      setIsCloudSaving(false);
    }
  };

  const handleOpenFromCloud = (id: string, data: any, meta?: Pick<CloudCharacter, 'revision' | 'updated_at'>) => {
    handleLoadCharacter(data, id, meta);
    setCloudSync('ready');
    toast.dismiss('cloud-conflict');
    toast.dismiss('cloud-load-failed');
  };

  const handleCreateNew = () => {
    forgetCloud();
    setCharacter(createDefaultCharacter());
    setCloudSync('ready');
    toast.dismiss('cloud-conflict');
    toast.dismiss('cloud-load-failed');
  };

  const cloudStatusMessage =
    cloudSync === 'loading'
      ? 'Carregando ficha da nuvem…'
      : cloudSync === 'load_failed'
        ? 'Falha ao carregar a ficha · auto-save pausado'
        : cloudSync === 'conflict'
          ? 'Conflito com outra versão · auto-save pausado'
          : null;

  // Atributo usado nos testes: valor da ficha + aumentos até o fim da cena (Ímpeto −3)
  const getEffectiveAttributeValue = (attribute: AttributeKey): number =>
    boostedAttributeDie(character.attributes[attribute] ?? 6, character.profile.sceneBoosts[attribute]);

  // ---------- Perfil psicológico ----------
  const coreRank = getCoreRank(character.profile, character.skills);
  const [isAbilityPickerOpen, setIsAbilityPickerOpen] = useState(false);
  // lista estável: a vitrine 3D só recria as cartas quando ela muda
  const knownAbilityIds = useMemo(
    () => character.skills.map((s) => s.catalogId).filter((id): id is string => !!id),
    [character.skills],
  );

  const makeProfileSkill = (fields: ReturnType<typeof abilityToSkillFields>): Skill => ({
    id: `${Date.now()}-${fields.catalogId}`,
    ...fields,
  });

  // ---------- Nível e vocação ----------
  const patamar = patamarDoNivel(character.nivel);
  const vocacaoNaFicha = { patamar, escolha: character.vocacaoEscolha };
  const perito = efeitoPerito(character.vocation, character.vocacaoEscolha, patamar.id);
  /** Perícias como valem nos testes: treino da ficha + dado do Perito. */
  const pericias = comPerito(character.pericias, perito);
  const bonusPerito = (periciaId: string | undefined) => (perito && perito.periciaId === periciaId ? perito.bonus : 0);

  const handleVocacaoChange = (vocation: VocacaoId | '', vocacaoEscolha: string) =>
    setCharacter((prev) =>
      sincronizarBonusVocacao({
        ...prev,
        vocation,
        vocacaoEscolha,
        skills: syncCartaVocacao(prev.skills, vocation, makeCarta),
      })
    );

  // ---------- Criação e level up: acontecem na própria ficha ----------
  const [momento, setMomento] = useState<Momento | null>(null);
  const [abertura, setAbertura] = useState<(Abertura & { modo: 'criar' | 'subir' | 'mestre' }) | null>(null);
  /** Com a abertura na tela, as peças da primeira etapa esperam ela se abrir. */
  const esperaLevelUp = abertura ? ESPERA_ABERTURA : 0;
  const levelUp = useLevelUp<CharacterData>(character, (mudar) => setCharacter(mudar));
  /** O que a ficha mostra: a prévia das escolhas durante o level up. */
  const visivel = levelUp.previa ?? character;
  const patamarVisivel = levelUp.ativo ? levelUp.patamar : patamar;
  const peritoVisivel = levelUp.ativo ? efeitoPerito(visivel.vocation, visivel.vocacaoEscolha, patamarVisivel.id) : perito;
  const periciasVisiveis = levelUp.ativo ? comPerito(visivel.pericias, peritoVisivel) : pericias;

  const abrirLevelUp = () => {
    if (abertura) return;
    setOpenSidebar(null);
    setShowSettings(false);
    const modo = !character.progressao.criada ? 'criar' : character.nivel >= NIVEL_MAX ? 'mestre' : 'subir';
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) levelUp.iniciar(modo);
    else
      setAbertura({
        modo,
        numero: character.nivel,
        titulo: { criar: 'Criar personagem', subir: 'Level up', mestre: 'Treinamento' }[modo],
      });
  };
  const confirmarLevelUp = () => {
    const { modo } = levelUp;
    if (modo === 'subir')
      setMomento({ de: character.nivel, para: levelUp.nivel, patamar: levelUp.patamarNovo ? levelUp.patamar.nome : undefined });
    if (modo === 'criar') setMomento({ de: 0, para: 1, patamar: levelUp.patamar.nome });
    if (modo === 'desfazer') toast.info(`De volta ao nível ${levelUp.previa?.nivel}`);
    if (modo === 'mestre') toast.success(`Treinamento: ${findProfileAbility(levelUp.cartaEscolhida ?? undefined)?.name}`);
    levelUp.confirmar(makeProfileSkill);
  };

  /** Etapas em que a área de habilidades vira a mesa de cartas para escolher. */
  const escolhaDeCartas =
    levelUp.etapa === 'treinamento' && levelUp.ativo
      ? gruposTreino(levelUp.treinos)
      : levelUp.etapa === 'perfil' && levelUp.ativo
        ? gruposPerfil()
        : levelUp.etapa === 'vocacao' && levelUp.ativo
          ? gruposVocacao(levelUp.patamar)
          : null;

  /** Carta confirmada: o level up segue quando o impacto dela termina. */
  const [cartaConfirmada, setCartaConfirmada] = useState<{ etapa: Etapa; ultima: boolean } | null>(null);
  const seguirLevelUp = (ultima: boolean) => {
    const parado = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (escolhaDeCartas && levelUp.cartaEscolhida && !parado) setCartaConfirmada({ etapa: levelUp.etapa, ultima });
    else if (ultima) confirmarLevelUp();
    else levelUp.avancar();
  };
  const aposImpacto = () => {
    setCartaConfirmada(null);
    if (cartaConfirmada?.ultima) confirmarLevelUp();
    else levelUp.avancar();
  };
  // cancelar no meio do impacto não pode deixar a confirmação pendente para a próxima vez
  useEffect(() => {
    if (!levelUp.ativo) setCartaConfirmada(null);
  }, [levelUp.ativo]);

  /** Seção da ficha: acesa ou apagada conforme a etapa; só a da vez recebe toques. */
  const secao = (id: Secao) => ({
    'data-secao': id,
    'data-apagada': levelUp.ativo && !levelUp.foco?.includes(id),
    inert: levelUp.ativo && (levelUp.etapa === 'resumo' || levelUp.foco?.[0] !== id),
  });

  // cada etapa traz a sua seção para a tela
  const alvoDaEtapa = levelUp.foco?.[0];
  useEffect(() => {
    if (!alvoDaEtapa) return;
    const quadro = requestAnimationFrame(() => {
      const el = document.querySelector<HTMLElement>(`[data-secao="${alvoDaEtapa}"]`);
      if (!el) return;
      const cabe = el.offsetHeight < window.innerHeight - 160;
      const suave = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      el.scrollIntoView({ block: cabe ? 'center' : 'start', behavior: suave ? 'smooth' : 'auto' });
    });
    return () => cancelAnimationFrame(quadro);
  }, [alvoDaEtapa, levelUp.etapa]);

  const updateProfile = (update: (profile: ProfileState, prev: CharacterData) => ProfileState) =>
    setCharacter((prev) => ({ ...prev, profile: update(prev.profile, prev) }));

  /** Gasta PD (Determinação) como custo de habilidade. Retorna false se não houver o bastante. */
  const spendPD = (amount: number): boolean => {
    if (character.sanity.current < amount) return false;
    setCharacter((prev) => ({ ...prev, sanity: { ...prev.sanity, current: Math.max(0, prev.sanity.current - amount) } }));
    return true;
  };

  /** Recupera PD, até o máximo. */
  const gainPD = (amount: number) =>
    setCharacter((prev) => ({
      ...prev,
      sanity: { ...prev.sanity, current: Math.max(prev.sanity.current, Math.min(prev.sanity.max, prev.sanity.current + amount)) },
    }));

  /** A rodada virou: os usos do perfil voltam e os poderes de Morte e Conhecimento andam. O jogador avisa. */
  const passarRodada = () => {
    const { usedRound } = character.profile;
    const { morte, conhecimento } = character;
    setCharacter((prev) => ({
      ...prev,
      profile: startNewRound(prev.profile),
      morte: passarRodadaMorte(prev.morte),
      conhecimento: passarRodadaConhecimento(prev.conhecimento),
    }));
    toast('Rodada passada', {
      id: 'rodada', // um aviso só: vários empilhados cobriam as cartas
      action: {
        label: 'Desfazer',
        onClick: () => setCharacter((prev) => ({ ...prev, profile: { ...prev.profile, usedRound }, morte, conhecimento })),
      },
    });
  };

  /** Gasta PV como custo de habilidade (custo não é dano: não conta para Retaliação). */
  const spendPV = (amount: number): boolean => {
    if (character.hp.current < amount) return false;
    updateVitality((s) => applyDamage(s, amount));
    return true;
  };

  const handleSelectProfile = (id: ProfileId | null) => {
    if (id === character.profile.id) return;
    setCharacter((prev) => ({
      ...prev,
      profile: createProfileState(id),
      skills: swapCoreSkill(prev.skills, prev.profile.id, id, makeProfileSkill),
    }));
    if (id) toast.success(`Perfil ${PROFILES[id].name}: ${PROFILES[id].core.name} adicionada às habilidades.`);
  };

  const handleAddProfileAbility = (ability: ProfileAbility) => {
    setCharacter((prev) =>
      prev.skills.some((s) => s.catalogId === ability.id)
        ? prev
        : { ...prev, skills: [...prev.skills, makeProfileSkill(abilityToSkillFields(ability, 'base'))] }
    );
    toast.success(`${ability.name} adicionada às habilidades.`);
  };

  const handleSetSkillRank = (id: string, rank: AbilityRank) => {
    setCharacter((prev) => {
      const skills = prev.skills.map((skill) => {
        const ability = skill.id === id ? findProfileAbility(skill.catalogId) : undefined;
        return ability ? { ...skill, ...abilityToSkillFields(ability, rank) } : skill;
      });
      // Rebaixar a habilidade de perfil reduz a barra/marcadores ao novo limite
      return { ...prev, skills, profile: limitarRecursos(prev.profile, skills) };
    });
  };

  // Cena em andamento: a furtividade e a perseguição leem os dados do último teste parado na tela
  const [ultimoTeste, setUltimoTeste] = useState<ResultadoTeste | null>(null);
  const updateCena = (update: (cena: Cena) => Cena) =>
    setCharacter((prev) => {
      if (!prev.cena) return prev;
      const cena = update(prev.cena);
      return cena === prev.cena ? prev : { ...prev, cena };
    });

  const handleEndScene = () => setCharacter((prev) => ({ ...prev, cena: null, sangue: secarSangue(prev.sangue), morte: fimDeCenaMorte(prev.morte), conhecimento: fimDeCenaConhecimento(prev.conhecimento), energia: fimDeCenaEnergia(prev.energia) }));

  const handleNewScene = (tipo: CenaTipo) => {
    const { state, applied } = startNewScene(character.profile, character.skills);
    // nova cena: o pavor da cena anterior passa e Forçar o Limite volta a valer
    setCharacter((prev) => ({
      ...prev,
      profile: state,
      cena: criarCena(tipo, Date.now(), prev.attributes['físico']),
      pavor: { ...prev.pavor, active: false, sceneUsed: false },
      sanityReserve: startSanityScene(prev.sanityReserve),
      sangue: secarSangue(prev.sangue),
      morte: fimDeCenaMorte(prev.morte),
      conhecimento: fimDeCenaConhecimento(prev.conhecimento),
      energia: fimDeCenaEnergia(prev.energia),
    }));
    toast.info(`Nova cena: ${cenaNome(tipo).toLowerCase()}`, { description: applied.length ? applied.join(' · ') : 'Ímpeto, marcadores e aumentos da cena anterior foram zerados.' });
  };

  // Dados comprados com ímpeto e dados de relações invocadas entram no próximo teste
  const takePendingBonusDice = (): number[] => {
    const pending = character.profile.pendingBonusDice;
    const free = character.profile.freeDice;
    if (pending.length || free.length) updateProfile((p) => ({ ...p, pendingBonusDice: [], freeDice: [] }));
    const relacaoDados = tomarDadosPendentes(character.relacoes).dados;
    if (relacaoDados.length) setCharacter((prev) => ({ ...prev, relacoes: tomarDadosPendentes(prev.relacoes).relacoes }));
    return [...pending, ...free, ...relacaoDados];
  };

  /** Eclético: sobe o dado da perícia deste teste e devolve o PD dos passos que não couberam. */
  const takePericiaSteps = (die: number): number => {
    const { pendingSteps } = character.profile;
    if (!pendingSteps) return die;
    const { die: novo, sobra } = applyPericiaSteps(die, pendingSteps, patamar.dadoPericia);
    updateProfile((p) => ({ ...p, pendingSteps: 0 }));
    if (sobra) {
      gainPD(sobra);
      toast.info(`Eclético: a perícia já está no limite do patamar, ${sobra} PD de volta`);
    }
    return novo;
  };

  const updateRelacoes = (update: (relacoes: Relacao[]) => Relacao[]) =>
    setCharacter((prev) => ({ ...prev, relacoes: update(prev.relacoes) }));

  const diceProfileTools: DiceProfileTools | undefined =
    character.profile.id === 'executor'
      ? {
        executor: {
          failAmount: impetoPerFailure(coreRank),
          onFail: () => updateProfile((p, prev) => fillImpeto(p, impetoPerFailure(getCoreRank(p, prev.skills)), getCoreRank(p, prev.skills))),
          impeto: character.profile.impeto,
          postRollDice: getAbilityRank(character.skills, 'executor.impeto-controlado') ? impetoDiceOptions(coreRank) : null,
          podeSomarNaRa: getAbilityRank(character.skills, 'executor.impeto-controlado') === 'aprimorado',
          onSpendImpeto: (cost) => {
            if (character.profile.impeto < cost) return false;
            updateProfile((p) => spendImpeto(p, cost) ?? p);
            return true;
          },
        },
      }
      : character.profile.id === 'analista'
        ? {
          analista: {
            markers: character.profile.analysisMarkers,
            passo: (testeId) => analysisStep(character.profile, character.skills, testeId),
            onSpendMarker: (testeId) => {
              if (character.profile.analysisMarkers < 1) return false;
              updateProfile((p) => spendAnalysisOnTest(p, testeId) ?? p);
              return true;
            },
          },
        }
        : character.profile.id === 'vigilante'
          ? {
            vigilante: {
              rank: coreRank ?? 'base',
              canPay: character.sanity.current >= PRONTIDAO_COST,
              usada: wasUsed(character.profile, 'vigilante.prontidao'),
              onNovaRodada: passarRodada,
              onPay: () => {
                if (!spendPD(PRONTIDAO_COST)) return false;
                updateProfile((p) => markUsed(p, 'vigilante.prontidao', 'rodada'));
                return true;
              },
            },
          }
          : undefined;

  // Dado de Pavor ativo (null = sem pavor)
  const pavorDie = character.pavor?.active ? (character.pavor.die ?? DEFAULT_PAVOR_DIE) : null;
  const pavorAvailable = !character.pavor?.active && !character.pavor?.sceneUsed;

  // Troca do esquema de cores do Pavor em forma de onda que pinta a ficha
  const pavorActive = !!pavorDie;
  const previousPavorRef = useRef<boolean | null>(null);
  useEffect(() => {
    const root = document.documentElement;
    const previous = previousPavorRef.current;
    previousPavorRef.current = pavorActive;
    const apply = () => root.classList.toggle('pavor-mode', pavorActive);
    // Ao abrir a ficha (ou sem mudança real) aplica direto, sem onda
    if (previous === null || previous === pavorActive) {
      apply();
      return;
    }
    runPavorWave(apply, pavorActive ? 'forward' : 'backward');
  }, [pavorActive]);
  useEffect(() => () => document.documentElement.classList.remove('pavor-mode'), []);

  // Recebe o Dado de Pavor da cena. Se a cena já deu um, não acumula nem troca.
  const handleActivatePavor = (source: Pavor['source'], die = DEFAULT_PAVOR_DIE) => {
    setCharacter((prev) =>
      prev.pavor?.active || prev.pavor?.sceneUsed ? prev : { ...prev, pavor: { active: true, source, die, sceneUsed: true } },
    );
  };

  // Reserva de Sanidade
  // janela do teste: só sem WebGL (com o tórax 3D o teste acontece dentro do quadro)
  const [sanityTestOpen, setSanityTestOpen] = useState(false);
  const updateSanity = (update: (s: SanityState) => SanityState) =>
    setCharacter((prev) => ({ ...prev, sanityReserve: update(prev.sanityReserve) }));
  const handleSanityBet = (bet: SanityDice) => updateSanity((s) => spendBet(s, bet));
  const handleSanityAutoFail = () => {
    const before = character.sanityReserve;
    const after = failWithEmptyReserve(before);
    updateSanity(failWithEmptyReserve);
    if (after.ruptured) toast.error('Ruptura', { description: 'A reserva acabou no último grau: o personagem sai do controle do jogador.' });
    else toast.warning(`Grau de insanidade: ${gradeInfo(after.grade).name}`, { description: `Reserva nova: ${gradeInfo(after.grade).count}d${gradeInfo(after.grade).die}.` });
  };
  const handleForceLimit = () => {
    const after = forceLimit(character.sanityReserve);
    if (after === character.sanityReserve) return;
    updateSanity(forceLimit);
    toast.warning(`Forçou o limite: ${gradeInfo(after.grade).name}`, { description: `+${gradeInfo(after.grade).count}d${gradeInfo(after.grade).die} na reserva. Gaste a ação.` });
  };

  // Menu do coração: recuperar sanidade
  const handleSanityRecover = (kind: 'um' | 'descanso' | 'investigacao') => {
    const rule = kind === 'um' ? recoverOne : kind === 'descanso' ? longRest : endInvestigation;
    const after = rule(character.sanityReserve);
    if (after === character.sanityReserve) return;
    updateSanity(rule);
    const label = kind === 'um' ? 'Recuperou 1 dado' : kind === 'descanso' ? 'Descanso longo' : 'Fim da investigação';
    toast.success(label, { description: `Reserva: ${formatDice(after.dice)}` });
  };

  // Abraçando o Pavor: custa 5 de Determinação
  const PAVOR_EMBRACE_COST = 5;
  const handleEmbracePavor = (): boolean => {
    if (character.sanity.current < PAVOR_EMBRACE_COST) return false;
    setCharacter((prev) => ({
      ...prev,
      sanity: { ...prev.sanity, current: Math.max(0, prev.sanity.current - PAVOR_EMBRACE_COST) },
    }));
    return true;
  };

  const handleEndPavor = () => {
    setCharacter((prev) => ({ ...prev, pavor: { ...prev.pavor, active: false } }));
  };
  // Encerrar à mão (o mestre decidiu) também libera um novo pavor na mesma cena
  const handleClearPavor = () => {
    setCharacter((prev) => ({ ...prev, pavor: { ...prev.pavor, active: false, sceneUsed: false } }));
  };

  const handleSanityGradeChange = (steps: number) => updateSanity((s) => setGrade(s, s.grade + steps));

  const handleAttributeChange = (attr: keyof typeof character.attributes, value: number) => {
    setCharacter({
      ...character,
      attributes: { ...character.attributes, [attr]: value },
    });
  };

  const handleAddSkill = () => {
    const newSkill: Skill = {
      id: Date.now().toString(),
      name: 'Nova habilidade',
      origin: '',
      cost: '',
      effect: '',
    };
    setCharacter((prev) => ({ ...prev, skills: [...prev.skills, newSkill] }));
  };

  const handleUpdateSkill = (id: string, field: keyof Skill, value: string | number | boolean) => {
    setCharacter((prev) => ({
      ...prev,
      skills: prev.skills.map((skill) =>
        skill.id === id ? { ...skill, [field]: value } : skill
      ),
    }));
  };

  const handleDeleteSkill = (id: string) => {
    setCharacter((prev) => {
      const doNex = poderDaCarta(prev.skills.find((skill) => skill.id === id)?.catalogId);
      return {
        ...prev,
        skills: prev.skills.filter((skill) => skill.id !== id),
        nex: doNex ? esquecerPoder(prev.nex, doNex.marco) : prev.nex,
      };
    });
  };

  const handleReorderSkills = (draggedId: string, targetId: string) => {
    if (draggedId === targetId) return;

    setCharacter((prev) => {
      const fromIndex = prev.skills.findIndex((skill) => skill.id === draggedId);
      const toIndex = prev.skills.findIndex((skill) => skill.id === targetId);

      if (fromIndex === -1 || toIndex === -1) return prev;

      const reordered = [...prev.skills];
      const [moved] = reordered.splice(fromIndex, 1);
      reordered.splice(toIndex, 0, moved);

      return {
        ...prev,
        skills: reordered,
      };
    });
  };

  // Editáveis: dado de treino e, em Aptidão/Ofício, o campo. Nome e atributo-base vêm do catálogo
  // ---------- Sangue ----------
  const updateSangue = (update: (s: SangueState) => SangueState) =>
    setCharacter((prev) => ({ ...prev, sangue: update(prev.sangue) }));
  const fervendo = estaFervendo(character.nex, character.hp);
  // o teste que está no painel de dados e ainda aceita troca (utils/sangue: Espreitar a presa)
  const [testeNaMesa, setTesteNaMesa] = useState<TesteNaMesa | null>(null);
  const [trocaDeDado, setTrocaDeDado] = useState<TrocaDeDado | null>(null);

  const sangueNaFicha: SangueNaFicha = {
    estado: character.sangue,
    fervendo,
    pv: character.hp,
    pd: character.sanity.current,
    teste: testeNaMesa,
    onChange: updateSangue,
    onMoldar: (forma) => {
      if (spendPV(CUSTO_MOLDAR)) updateSangue((s) => moldar(s, forma));
    },
    onAtacar: () =>
      handleRollWeaponTest({
        ...createWeapon('sangue.arma'),
        name: 'Arma de sangue',
        damageBonus: ARMA_DE_SANGUE_DANO,
        skill: character.sangue.pericia,
      }),
    onCurar: (pv) => updateVitality((s) => applyHealing(s, pv)),
    onUsarPresa: (alvo, valor, faces) => {
      const { presa } = character.sangue;
      const custo = presa ? custoDaPresa(presa) : 0;
      if (!presa || (custo && !spendPD(custo))) return;
      updateSangue((s) => (s.presa ? { ...s, presa: { ...s.presa, usada: true } } : s));
      setTrocaDeDado({ id: Date.now(), origem: 'presa', alvo, valor, faces });
    },
  };

  // ---------- Morte ----------
  const updateMorte = (update: (m: MorteState) => MorteState) =>
    setCharacter((prev) => ({ ...prev, morte: update(prev.morte) }));

  const morteNaFicha: MorteNaFicha = {
    estado: character.morte,
    nivel: character.nivel,
    teste: testeNaMesa,
    onChange: updateMorte,
    onPassarRodada: passarRodada,
    onUsarGuardado: (alvo) => {
      const { guardado } = character.morte;
      if (!guardado) return;
      updateMorte(usarGuardado);
      setTrocaDeDado({ id: Date.now(), origem: 'guardado', alvo, valor: guardado.valor, faces: guardado.faces });
    },
    onSurtar: (acao) => {
      updateMorte((m) => surtar(m, acao));
      // condição normal: PV e PD iguais ao nível
      if (acao === 'descansar') updateVitality((s) => applyHealing(s, character.nivel));
      if (acao === 'relaxar') gainPD(character.nivel);
      if (acao === 'consertar') setCharacter((prev) => ({ ...prev, inventory: restoreArmorPoint(prev.inventory) }));
    },
    onUsarDadoDoSurto: () => {
      const tipo = character.morte.dadoDoSurto;
      if (!tipo) return;
      updateMorte((m) => ({ ...m, dadoDoSurto: null }));
      updateProfile((p) => ({ ...p, freeDice: [...p.freeDice, DADO_DO_SURTO] }));
      toast.info(`+d${DADO_DO_SURTO} no próximo teste`, { description: `Vale para um teste de ${tipo}.` });
    },
  };

  // ---------- Conhecimento ----------
  const updateConhecimento = (update: (c: ConhecimentoState) => ConhecimentoState) =>
    setCharacter((prev) => ({ ...prev, conhecimento: update(prev.conhecimento) }));
  /** Tela para jogar de olhos fechados (Visão do oculto). */
  const [noEscuro, setNoEscuro] = useState(false);
  const deOlhosFechados = character.conhecimento.olhosFechados && temPoder(character.nex, 'conhecimento.visao');
  /** Precognição: o teste usa o dado já visto, que se gasta. */
  const visto = temPoder(character.nex, 'conhecimento.precognicao') ? character.conhecimento.visto : null;
  const comPrevisao = (atributo: AttributeKey, faces: number) => {
    const dado = dadoDeAtributo({ ...character.conhecimento, visto }, atributo, faces);
    if (dado.previsto !== undefined) updateConhecimento((c) => ({ ...c, visto: null }));
    return dado;
  };

  // ---------- Energia ----------
  const updateEnergia = (update: (e: EnergiaState) => EnergiaState) =>
    setCharacter((prev) => ({ ...prev, energia: update(prev.energia) }));
  /** O que a Energia cobra no próximo teste: o jokenpô perdido (Afortunado) e a torre derrubada sem querer (Causalidade). */
  const cobrarEnergia = (): { azar?: boolean; forceInterference?: 1 } => {
    const { azar, falhaCritica } = character.energia;
    if (!azar && !falhaCritica) return {};
    updateEnergia((e) => ({ ...e, azar: false, falhaCritica: false }));
    return { ...(azar ? { azar } : {}), ...(falhaCritica ? { forceInterference: 1 as const } : {}) };
  };
  const energiaNaFicha: EnergiaNaFicha = {
    estado: character.energia,
    pd: character.sanity.current,
    onGastar: spendPD,
    onDevolver: gainPD,
    teste: testeNaMesa,
    onChange: updateEnergia,
    onTrocarNumero: (alvo, valor, faces) => {
      if (!testeNaMesa) return;
      setTrocaDeDado({ id: Date.now(), origem: 'numero', alvo, valor: character.energia.numero, faces });
      updateEnergia((e) => trocarNumero(e, valor, testeNaMesa.id));
    },
  };

  const conhecimentoNaFicha: ConhecimentoNaFicha = {
    estado: character.conhecimento,
    pd: character.sanity.current,
    atributos: {
      físico: getEffectiveAttributeValue('físico'),
      mental: getEffectiveAttributeValue('mental'),
      emoção: getEffectiveAttributeValue('emoção'),
    },
    teste: testeNaMesa,
    onChange: updateConhecimento,
    onPassarRodada: passarRodada,
    onGastar: spendPD,
    onSensitivo: (facesDaPessoa) => {
      if (!spendPD(CUSTO_SENSITIVO)) return null;
      const id = Date.now();
      setPendingRoll({
        id,
        periciaName: 'Sensitivo',
        attributeLabel: ATTRIBUTE_LABELS['emoção'],
        trainingLabel: `Emoção (1d${facesDaPessoa})`,
        segundoDado: 'A pessoa',
        ...comPrevisao('emoção', getEffectiveAttributeValue('emoção')),
        ...cobrarEnergia(),
        trainingDie: facesDaPessoa,
        pavorDie,
        bonusDiceSides: takePendingBonusDice(),
      });
      return id;
    },
    onNoEscuro: () => setNoEscuro(true),
  };

  const handleSetPericiaTraining = (id: string, training: number) => {
    setCharacter((prev) => ({
      ...prev,
      pericias: prev.pericias.map((pericia) => (pericia.id === id ? { ...pericia, training } : pericia)),
    }));
  };

  const handleSetPericiaField = (id: string, field: string | undefined) => {
    setCharacter((prev) => ({
      ...prev,
      pericias: prev.pericias.map((pericia) =>
        pericia.id === id ? makePericiaEntry(pericia.id, pericia.training, field) : pericia
      ),
    }));
  };

  const handleRollPericia = (
    id: string,
    selectedAttribute: keyof CharacterData['attributes'],
    bonusDiceSides: number[] = [],
    passos: PassosTeste = SEM_PASSOS, // mexidos à mão no menu da perícia
    comPassoExtra = false, // Esforço extra da perseguição
  ): number => {
    const pericia = pericias.find((p) => p.id === id);
    if (!pericia) return 0;
    const rollId = Date.now();

    const selectedAttributeKey = selectedAttribute as AttributeKey;
    const ajustados = aplicarPassos(
      getEffectiveAttributeValue(selectedAttributeKey),
      takePericiaSteps(pericia.training),
      passos,
    );
    const comPasso = comPassoExtra ? subirPasso(ajustados.atributo, ajustados.pericia) : ajustados;
    // Arma de sangue: a ferramenta moldada entra neste teste
    const comFerramenta = character.sangue.ferramentaPronta && temPoder(character.nex, 'sangue.arma');
    if (comFerramenta) updateSangue((s) => ({ ...s, ferramentaPronta: false }));
    const { atributo: normalizedAttribute, pericia: trainingDie } = comFerramenta
      ? subirPasso(comPasso.atributo, comPasso.pericia)
      : comPasso;

    const trainingLabel = getTrainingLabelForDie(trainingDie);

    setPendingRoll({
      id: rollId,
      periciaName: pericia.name || 'Pericia sem nome',
      attributeLabel: `${ATTRIBUTE_LABELS[selectedAttributeKey]}`,
      trainingLabel,
      ...comPrevisao(selectedAttributeKey, normalizedAttribute),
      ...cobrarEnergia(),
      trainingDie,
      modifier: bonusPerito(id),
      pavorDie,
      bonusDiceSides: [
        ...bonusDiceSides,
        ...(id === 'percepcao' && deOlhosFechados ? [DADO_DA_VISAO] : []),
        ...takePendingBonusDice(),
      ],
    });
    return rollId;
  };

  const handleRollWeaponTest = (weapon: Weapon) => {
    if (!weapon.attribute || !weapon.skill) return;
    if (!canFire(weapon, getAmmoStock(character.inventory, character.weapons))) {
      toast.error(NO_AMMO_MESSAGE);
      return;
    }

    const attributeKey = weapon.attribute as AttributeKey;
    const normalizedAttribute = getEffectiveAttributeValue(attributeKey);

    // Dado de treino da perícia da arma (nomes antigos, como Ocultismo, também casam)
    const periciaId = matchPericiaName(weapon.skill);
    const skillTrainingDie = takePericiaSteps(getPericiaDie(pericias, periciaId ?? ''));

    setPendingRoll({
      id: Date.now(),
      periciaName: weapon.name || 'Arma sem nome',
      attributeLabel: `${ATTRIBUTE_LABELS[attributeKey] || weapon.attribute}`,
      trainingLabel: `${weapon.skill} (1d${skillTrainingDie})`,
      ...comPrevisao(attributeKey, normalizedAttribute),
      ...cobrarEnergia(),
      trainingDie: skillTrainingDie,
      weaponName: weapon.name || 'Arma sem nome',
      // Ameaçadora: crítico também no 19 do presságio; Certeira/Precisa: +1/+2 no ataque
      criticalThreshold: getCriticalThreshold(weapon),
      weaponAttack: getWeaponAttackInfo(weapon),
      modifier: getAttackModifier(weapon) + bonusPerito(periciaId),
      pavorDie,
      bonusDiceSides: takePendingBonusDice(),
    });

    // Analista com Ponto fraco: atacar dá marcadores de análise
    const pontoFraco = character.profile.id === 'analista' ? getAbilityRank(character.skills, 'analista.ponto-fraco') : null;
    if (pontoFraco) {
      const amount = pontoFraco === 'aprimorado' ? 2 : 1;
      updateProfile((p, prev) => gainAnalysis(p, amount, getCoreRank(p, prev.skills)));
      toast.info(`Ponto fraco: +${amount} marcador(es) de análise`);
    }

    // Minimiza/fecha o menu lateral quando fazer um ataque
    setOpenSidebar(null);
  };

  const handleVitalChange = (type: 'sanity', field: 'current' | 'max', value: number): void => {
    setCharacter((prev) => {
      const nextChar = { ...prev };
      nextChar[type] = { ...prev[type], [field]: value };
      if (field === 'current' && value < prev[type].current) nextChar.profile = retaliate(prev.profile, prev.skills, 'pd');
      return nextChar;
    });
  };

  // Vitalidade: toda a regra fica em utils/vitality
  const pickVitality = (c: CharacterData): VitalityState => ({
    hp: c.hp,
    injuryTestPending: c.injuryTestPending,
  });
  const updateVitality = (update: (state: VitalityState) => VitalityState) => {
    setCharacter((prev) => ({ ...prev, ...update(pickVitality(prev)) }));
  };

  const handleDamage = (amount: number) =>
    setCharacter((prev) => {
      const next = { ...prev, ...applyDamage(pickVitality(prev), amount) };
      if (next.hp.current < prev.hp.current) next.profile = retaliate(prev.profile, prev.skills, 'pv');
      return next;
    });

  const vitalityHandlers: VitalityHandlers = {
    onDamage: handleDamage,
    onHeal: (amount) => updateVitality((s) => applyHealing(s, amount)),
    onSetCurrent: (value) => updateVitality((s) => setCurrentHp(s, value)),
    onSetMax: (value) => updateVitality((s) => setMaxHp(s, value)),
    onResolveInjuryTest: () => updateVitality((s) => ({ ...s, injuryTestPending: false })),
  };

  const handleAddInventoryItem = (data?: Partial<InventoryItem>, weaponData?: Partial<Weapon>) => {
    const newId = Date.now().toString();
    const newItem: InventoryItem = {
      id: newId,
      name: 'Novo Item',
      description: '',
      type: 'common',
      shape: [[true]],
      rotation: 0,
      containerId: data?.type === 'dead_weight' ? 'dead_weight' : 'main',
      position: { x: 0, y: 0 },
      ...data,
    };

    setCharacter((prev) => {
      const nextState = { ...prev, inventory: [...prev.inventory, newItem] };

      if (newItem.type === 'weapon' && !prev.weapons.some(w => w.id === newItem.id)) {
        // Arma escolhida do catálogo com o nome padrão: o item fica com o nome da arma
        if (weaponData?.name && ['', 'Nova Arma', 'Novo Item'].includes(newItem.name.trim())) {
          newItem.name = weaponData.name;
        }
        nextState.weapons = [...prev.weapons, {
          ...createWeapon(newItem.id),
          ...weaponData,
          id: newItem.id,
          name: newItem.name,
        }];
      }
      return nextState;
    });
  };

  const handleUpdateInventoryItem = (id: string, field: keyof InventoryItem, value: any) => {
    setCharacter((prev) => {
      const nextState = { ...prev };
      nextState.inventory = prev.inventory.map((item) =>
        item.id === id ? { ...item, [field]: value } : item
      );

      // Sincronizar nome da arma se mudar no inventário
      if (field === 'name' && prev.weapons.some(w => w.id === id)) {
        nextState.weapons = prev.weapons.map(w => w.id === id ? { ...w, name: value } : w);
      }

      // Se o tipo mudou para 'weapon' e a arma não existia, criá-la
      if (field === 'type' && value === 'weapon' && !prev.weapons.some(w => w.id === id)) {
        const item = nextState.inventory.find(i => i.id === id);
        if (item) {
          nextState.weapons = [...prev.weapons, { ...createWeapon(item.id), name: item.name }];
        }
      }

      return nextState;
    });
  };

  const handleDeleteInventoryItem = (id: string) => {
    setCharacter((prev) => {
      const nextState = {
        ...prev,
        inventory: prev.inventory.filter((item) => item.id !== id),
      };
      // If it was a weapon, delete the weapon entry too
      if (prev.weapons.some(w => w.id === id)) {
        nextState.weapons = prev.weapons.filter(w => w.id !== id);
      }
      return nextState;
    });
  };

  const handleUpdateWeapon = (weaponId: string, field: keyof Weapon, value: any) => {
    setCharacter((prev) => {
      const nextState = { ...prev };
      nextState.weapons = prev.weapons.map((w) =>
        w.id === weaponId ? { ...w, [field]: value } : w
      );

      // Se mudou o nome da arma, muda o nome no inventário tbm
      if (field === 'name' && prev.inventory.some(i => i.id === weaponId)) {
        nextState.inventory = prev.inventory.map(i => i.id === weaponId ? { ...i, name: value } : i);
      }

      return nextState;
    });
  };

  const handleAddWeapon = (initialData?: Partial<Weapon>) => {
    const newId = initialData?.id || Date.now().toString();
    const newWeapon: Weapon = {
      ...createWeapon(newId),
      ...initialData,
    };

    setCharacter((prev) => {
      const nextState = { ...prev, weapons: [...prev.weapons, newWeapon] };

      // Create an inventory item for the weapon if it doesn't exist
      if (!prev.inventory.some(i => i.id === newId)) {
        nextState.inventory = [...prev.inventory, {
          id: newId,
          name: newWeapon.name,
          description: 'Arma Adicionada pelo Menu',
          type: 'weapon',
          shape: [[true, true]], // 1x2 generic shape
          rotation: 0,
          containerId: 'unassigned', // Put in "unassigned" so the user can find it and drag to grid
          position: { x: 0, y: 0 },
        }];
      }
      return nextState;
    });
  };

  const handleDeleteWeapon = (weaponId: string) => {
    setCharacter((prev) => {
      const nextState = {
        ...prev,
        weapons: prev.weapons.filter((w) => w.id !== weaponId),
      };
      // Delete corresponding inventory item
      if (prev.inventory.some(i => i.id === weaponId)) {
        nextState.inventory = prev.inventory.filter(i => i.id !== weaponId);
      }
      return nextState;
    });
  };

  const handleToggleWeaponActive = (weaponId: string) => {
    // item fora da mochila não equipa (desequipar sempre pode)
    const isActive = character.weapons.find((w) => w.id === weaponId)?.isActive;
    if (!isActive && character.inventory.find((i) => i.id === weaponId)?.outsideBag) {
      toast.error(OUTSIDE_BAG_BLOCK);
      return;
    }
    // Duas mãos: arma Grande ocupa as duas (utils/weapons)
    setCharacter((prev) => ({ ...prev, weapons: toggleWeaponEquipped(prev.weapons, weaponId) }));
  };

  const toggleInventoryPanel = () => {
    setOpenSidebar((prev) => (prev === 'inventory' ? null : 'inventory'));
  };

  const toggleInsanityPanel = () => {
    setOpenSidebar((prev) => (prev === 'insanity' ? null : 'insanity'));
  };

  const toggleRitualsPanel = () => {
    setOpenSidebar((prev) => (prev === 'rituals' ? null : 'rituals'));
  };

  const handleAddRitual = (ritual: Ritual) => {
    setCharacter((prev) => {
      const activeVersion = ritual.versions[ritual.activeVersion] ?? ritual.versions[0];
      const costValue = parseInt(activeVersion?.cost || '0') || 0;

      const newSanity = activeVersion?.retained
        ? {
          current: Math.max(0, prev.sanity.current - costValue),
          max: Math.max(0, prev.sanity.max - costValue),
        }
        : prev.sanity;

      return {
        ...prev,
        sanity: newSanity,
        rituals: [...prev.rituals, ritual],
      };
    });
  };



  const handleSetRitualVersion = (id: string, activeVersion: number) => {
    setCharacter((prev) => ({
      ...prev,
      rituals: prev.rituals.map((ritual) =>
        ritual.id === id
          ? {
            ...ritual,
            activeVersion: Math.max(0, Math.min(activeVersion, ritual.versions.length - 1)),
          }
          : ritual
      ),
    }));
  };

  const handleUpdateRitual = (id: string, ritual: Ritual) => {
    setCharacter((prev) => {
      const oldRitual = prev.rituals.find((r) => r.id === id);
      const oldVersion = oldRitual?.versions[oldRitual.activeVersion] ?? oldRitual?.versions[0];
      const newVersion = ritual.versions[ritual.activeVersion] ?? ritual.versions[0];
      const wasRetained = oldVersion?.retained ?? false;
      const isRetained = newVersion?.retained ?? false;
      const costValue = parseInt(newVersion?.cost || '0') || 0;

      let newSanity = prev.sanity;

      if (!wasRetained && isRetained) {
        // Ritual is being retained - deduct cost from current and max
        newSanity = {
          current: Math.max(0, prev.sanity.current - costValue),
          max: Math.max(0, prev.sanity.max - costValue),
        };
      } else if (wasRetained && !isRetained) {
        // Ritual is no longer retained - restore max sanity
        newSanity = {
          current: prev.sanity.current,
          max: prev.sanity.max + costValue,
        };
      }

      return {
        ...prev,
        sanity: newSanity,
        rituals: prev.rituals.map((item) => (item.id === id ? ritual : item)),
      };
    });
  };

  const handleRemoveRitual = (id: string) => {
    setCharacter((prev) => {
      const ritualToRemove = prev.rituals.find((r) => r.id === id);
      const currentVersion = ritualToRemove?.versions[ritualToRemove.activeVersion] ?? ritualToRemove?.versions[0];
      const costValue = parseInt(currentVersion?.cost || '0') || 0;

      let newSanity = prev.sanity;
      if (currentVersion?.retained) {
        // If removing a retained ritual, restore max sanity
        newSanity = {
          current: prev.sanity.current,
          max: prev.sanity.max + costValue,
        };
      }

      return {
        ...prev,
        sanity: newSanity,
        rituals: prev.rituals.filter((item) => item.id !== id),
      };
    });
  };

  const handleStartConjuration = (_ritual: Ritual) => {
    const ritual = _ritual;
    const activeVersion = ritual.versions[ritual.activeVersion] ?? ritual.versions[0];

    // We removed the block that prevented starting a conjuration for a retained ritual.
    // Retained rituals can now be conjured (and they will be suspended at turn 3).

    // Transe ritualístico exige Ocultismo treinado (acima de d4)
    if (!isPericiaTrained(getPericiaDie(pericias, PERICIA_IDS.rituais))) {
      alert("Apenas personagens com treinamento em Ocultismo podem iniciar um Transe Ritualístico.");
      return;
    }

    setPokerConjureState({
      ritualId: ritual.id,
      turn: 1,
      phase: 'draw',
      deck: [], // Deck is created in the overlay
      hand: [],
      discardLimit: 0,
      selectedCards: [],
    });

    setLastConjuredEffect(null); // Limpa o efeito anterior ao iniciar novo transe

    setIsConjurationOverlayOpen(true);
    if (!activeVersion?.retained) {
      setOpenSidebar(null); // Fecha a sidebar apenas para rituais não retidos
    }
  };

  const handleResumeConjuration = (ritualId?: string) => {
    if (ritualId && suspendedConjurations[ritualId] && pokerConjureState?.ritualId !== ritualId) {
      if (pokerConjureState) {
        setSuspendedConjurations(prev => ({ ...prev, [pokerConjureState.ritualId]: pokerConjureState }));
      }
      setPokerConjureState(suspendedConjurations[ritualId]);
      setSuspendedConjurations(prev => {
        const next = { ...prev };
        delete next[ritualId];
        return next;
      });
    }
    setIsConjurationOverlayOpen(true);
    setOpenSidebar(null);
  };

  const handleForceShowdown = () => {
    setPokerConjureState(prev => prev ? { ...prev, phase: 'showdown', selectedCards: [] } : prev);
    setIsConjurationOverlayOpen(true);
    setOpenSidebar(null);
  };

  const handleCancelConjuration = (effect?: string) => {
    if (effect && pokerConjureState) {
      const ritualId = pokerConjureState.ritualId;
      const type = character.rituals.find(r => r.id === ritualId)
        ?.versions[character.rituals.find(r => r.id === ritualId)?.activeVersion || 0]?.type || 'suporte';
      setLastConjuredEffect({ ritualId, effect, type });

      // If it was a suspended conjuration that we just concluded, remove it from suspended list
      if (suspendedConjurations[ritualId]) {
        setSuspendedConjurations(prev => {
          const newSuspended = { ...prev };
          delete newSuspended[ritualId];
          return newSuspended;
        });

        // Un-retain it and restore max sanity
        const ritualToUpdate = character.rituals.find(r => r.id === ritualId);
        if (ritualToUpdate) {
          const currentVersion = ritualToUpdate.versions[ritualToUpdate.activeVersion] ?? ritualToUpdate.versions[0];
          const costValue = parseInt(currentVersion?.cost || '0') || 0;

          setCharacter(prev => ({
            ...prev,
            sanity: {
              ...prev.sanity,
              current: prev.sanity.current,
              max: prev.sanity.max + costValue, // restaura max
            },
            rituals: prev.rituals.map(r => r.id === ritualId ? {
              ...r,
              versions: r.versions.map((v, i) => i === r.activeVersion ? { ...v, retained: false } : v)
            } : r)
          }));
        }
      }
    }
    setPokerConjureState(null);
    setIsConjurationOverlayOpen(false);
  };

  const handleSuspendConjuration = (state: PokerConjureState) => {
    setSuspendedConjurations(prev => ({
      ...prev,
      [state.ritualId]: state
    }));
    setPokerConjureState(null);
    setLastConjuredEffect(null); // Limpa o efeito para não mostrar card vazio
    setIsConjurationOverlayOpen(false);
    setOpenSidebar('rituals'); // Volta para a tela de rituais
  };

  const handleReleaseRitual = (ritualId: string) => {
    const suspendedState = suspendedConjurations[ritualId];
    if (suspendedState) {
      // Retoma o transe diretamente na fase de showdown
      setPokerConjureState({ ...suspendedState, phase: 'immediate_showdown' });
      setIsConjurationOverlayOpen(true);
      setOpenSidebar(null);
    }
  };

  const handleResolveRitual = (ritualId: string) => {
    setRitualResolveState({ ritualId });
    setOpenSidebar('rituals');
  };

  const handlePerformResolveRoll = async () => {
    if (!ritualResolveState) return;

    const ritual = character.rituals.find((r) => r.id === ritualResolveState.ritualId);
    if (!ritual) return;

    const version = ritual.versions[ritual.activeVersion] ?? ritual.versions[0];
    const costValue = parseInt(version.cost || '0') || 0;
    const difficulty = 7 + costValue;

    const attributeKey = (ritualResolveState.selectedAttribute ?? 'físico') as AttributeKey;
    const attributeValue = getEffectiveAttributeValue(attributeKey);
    const pericia = pericias.find((p) => p.id === ritualResolveState.selectedPericiaId) ?? pericias[0];
    const trainingDie = pericia?.training ?? 4;

    setRitualResolveState((prev) => (prev ? { ...prev, isRolling: true, difficulty } : prev));

    const animationDuration = 900;
    const start = Date.now();
    let lastUpdate = start;
    let rafId: number | null = null;

    const animate = () => {
      const now = Date.now();
      const elapsed = now - start;
      if (elapsed < animationDuration) {
        if (now - lastUpdate > 40) {
          // show random values
          setRitualResolveState((prev) =>
            prev
              ? { ...prev, rolls: [rollDie(attributeValue), rollDie(trainingDie)] }
              : prev
          );
          lastUpdate = now;
        }
        rafId = requestAnimationFrame(animate);
        return;
      }

      // final rolls
      const attrRoll = rollDie(attributeValue);
      const trainRoll = Math.floor(Math.random() * trainingDie) + 1;
      const total = attrRoll + trainRoll + bonusPerito(pericia?.id);
      const passed = total >= difficulty;

      setRitualResolveState((prev) =>
        prev
          ? { ...prev, rolls: [attrRoll, trainRoll], total, passed, isRolling: false, difficulty }
          : prev
      );
      if (rafId) cancelAnimationFrame(rafId);
    };

    animate();
  };

  const handleCloseResolve = () => {
    setRitualResolveState(null);
    setPokerConjureState(null);
  };

  const handleAddInsanity = (insanity: Insanity) => {
    setCharacter({ ...character, insanities: [...character.insanities, insanity] });
  };

  const handleUpdateInsanity = (id: string, insanity: Insanity) => {
    setCharacter({
      ...character,
      insanities: character.insanities.map((i) => (i.id === id ? insanity : i)),
    });
  };

  const handleRemoveInsanity = (id: string) => {
    setCharacter({
      ...character,
      insanities: character.insanities.filter((i) => i.id !== id),
    });
  };

  const handleAddPower = (power: ParanormalPower) => {
    setCharacter({ ...character, paranormalPowers: [...character.paranormalPowers, power] });
  };

  const handleUpdatePower = (id: string, power: ParanormalPower) => {
    setCharacter({
      ...character,
      paranormalPowers: character.paranormalPowers.map((p) => (p.id === id ? power : p)),
    });
  };

  const handleRemovePower = (id: string) => {
    setCharacter({
      ...character,
      paranormalPowers: character.paranormalPowers.filter((p) => p.id !== id),
    });
  };

  const handleInvokeInsanity = (insanity: Insanity, action?: 'fobia-mestre' | 'fobia-jogador' | 'mania-complicacao' | 'mania-influencia') => {
    if (action === 'mania-influencia') {
      // 1 compulsão por influência; na terceira o contador zera
      const currentCompulsoes = insanity.compulsoes || 0;
      setCharacter((prev) => ({
        ...prev,
        insanities: prev.insanities.map((i) =>
          i.id === insanity.id ? { ...i, compulsoes: currentCompulsoes >= 2 ? 0 : currentCompulsoes + 1 } : i,
        ),
      }));
      return;
    }

    // Fobia ativa o Dado de Pavor d6 até o pavor passar
    if (insanity.type === 'fobia') {
      handleActivatePavor('fobia');
      setOpenSidebar(null);
    }
  };

  const handleLoadCharacter = (
    data: Partial<Omit<CharacterData, 'rituals'>> & {
      expertises?: Array<{ id: string; name: string }>;
      skills?: Array<
        Partial<Skill> & {
          id: string;
          name?: string;
          source?: string;
          description?: string;
          damage?: string;
          cost?: string | number;
        }
      >;
      rituals?: LoadedRitual[];
    },
    cloudId?: string | null,
    cloudMeta?: Pick<CloudCharacter, 'revision' | 'updated_at'>
  ) => {
    levelUp.cancelar(); // outra ficha: as escolhas em andamento não valem para ela
    // Sempre parte da ficha em branco: nada da ficha anterior "vaza" para a carregada
    const base = createDefaultCharacter();
    const loadedSkills: Skill[] = Array.isArray(data.skills)
      ? data.skills.map((skill) => {
        const s = skill as any;
        // Habilidade de perfil: o texto vem sempre do catálogo (fichas antigas guardam o texto da época)
        const ability = findProfileAbility(s.catalogId);
        const rank = typeof s.rank === 'string' && s.rank in RANK_LABELS ? (s.rank as AbilityRank) : undefined;
        if (ability) return { id: s.id, ...abilityToSkillFields(ability, rank ?? 'base') };
        return {
          id: s.id,
          name: s.name ?? 'Habilidade',
          origin: s.origin ?? s.source ?? '',
          cost: s.cost != null ? String(s.cost) : '',
          effect: s.effect ?? s.description ?? s.damage ?? '',
          catalogId: typeof s.catalogId === 'string' && (vocacaoDaCarta(s.catalogId) || s.catalogId.startsWith('nex.')) ? s.catalogId : undefined,
          rank,
        };
      })
      : [];

    // Lista fixa: treino por id (formato novo) ou por nome (fichas antigas)
    const loadedPericias = buildPericias(Array.isArray(data.pericias) ? data.pericias : data.expertises);
    const savedLegacy = Array.isArray((data as any).legacyPericias) ? ((data as any).legacyPericias as Pericia[]) : [];
    const legacyPericias = [
      ...savedLegacy,
      ...loadedPericias.legacy.filter((p) => !savedLegacy.some((s) => s.name === p.name)),
    ];

    const normalizeRitualVersion = (version: Partial<RitualVersion> | undefined): RitualVersion => ({
      name: version?.name ?? '',
      circle: version?.circle ?? '',
      cost: version?.cost ?? '',
      duration: version?.duration ?? '',
      resistance: Number(version?.resistance ?? 0),
      type: version?.type ?? 'suporte',
      description: version?.description ?? '',
      retained: Boolean(version?.retained ?? false),
    });

    const loadedRituals: Ritual[] = Array.isArray(data.rituals)
      ? data.rituals.map((ritual) => {
        const versions = Array.isArray(ritual.versions) && ritual.versions.length > 0
          ? ritual.versions.slice(0, 3).map((version) => normalizeRitualVersion(version))
          : [
            normalizeRitualVersion({
              name: ritual.name,
              circle: ritual.circle,
              cost: ritual.cost,
              duration: ritual.duration,
              resistance: ritual.resistance,
              type: ritual.type,
              description: ritual.description,
              retained: ritual.retained,
            }),
          ];

        return {
          id: ritual.id ?? Date.now().toString(),
          versions,
          activeVersion: Math.max(
            0,
            Math.min(Number(ritual.activeVersion ?? 0), versions.length - 1)
          ),
        };
      })
      : [];



    // Fichas antigas: o novo atributo assume o maior valor entre os antigos que ele absorveu
    const loadedAttributes = (data.attributes ?? {}) as Record<string, number | undefined>;
    const legacyAttributeValue = (attribute: AttributeKey): number | undefined => {
      const values = Object.entries(LEGACY_ATTRIBUTE_MAP)
        .filter(([legacyKey, newKey]) => newKey === attribute && loadedAttributes[legacyKey] != null)
        .map(([legacyKey]) => Number(loadedAttributes[legacyKey]));
      return values.length > 0 ? Math.max(...values) : undefined;
    };
    // Fichas salvas antes da escala de dados guardavam atributos de 0 a 5
    // (JSONs exportados sem attributeScale têm a escala deduzida pelos valores)
    const isDiceScale = detectAttributeScale(data as any) === 'dice';
    const resolveAttributeDie = (attribute: AttributeKey): number | undefined => {
      const raw = loadedAttributes[attribute] ?? legacyAttributeValue(attribute);
      if (raw == null) return undefined;
      return isDiceScale ? Number(raw) : legacyAttributeValueToDie(Number(raw));
    };

    const vocacaoSalva = normalizeVocacao(data);
    // o bônus do NEX é conferido ao carregar: a regra de um poder pode ter mudado
    const next: CharacterData = sincronizarBonusNex({
      ...base,
      name: typeof data.name === 'string' ? data.name : base.name,
      nivel: normalizeNivel(data.nivel),
      progressao: normalizeProgressao(data.progressao, vocacaoSalva.vocation, normalizeNivel(data.nivel)),
      nex: normalizeNex(data.nex),
      sangue: normalizeSangue(data.sangue),
      morte: normalizeMorte(data.morte),
      conhecimento: normalizeConhecimento(data.conhecimento),
      energia: normalizeEnergia(data.energia),
      // fichas antigas: `vocation` era texto livre; o que não é nome de vocação vira ocupação
      ...vocacaoSalva,
      // fichas antigas: o dado de sanidade (d4–d20) vira o Grau de Insanidade
      sanityReserve: normalizeSanity((data as any).sanityReserve, (data as any).sanityDie),
      sanity: data.sanity ? {
        current: Number(data.sanity.current ?? base.sanity.current),
        max: Number(data.sanity.max ?? base.sanity.max),
      } : base.sanity,
      // os bolsos viraram o caderno: o que estava neles volta para a mochila
      inventory: Array.isArray(data.inventory) ? data.inventory.map((item: InventoryItem) => legacyProtectionToArmor(legacyVestToClothing(pocketItemToBag(dropLegacyItemArt(item))))) : base.inventory,
      caderno: normalizeNotebook(data.caderno),
      riqueza: normalizeRiqueza(data.riqueza),
      mainContainer: normalizeMainContainer(data.mainContainer),
      inventoryMode: data.inventoryMode === 'grid' ? 'grid' : 'livre',
      weapons: Array.isArray(data.weapons)
        ? data.weapons.map((weapon) =>
            normalizeWeapon(weapon, (a) => normalizeAttributeKey(typeof a === 'string' ? a : undefined) ?? 'físico'))
        : base.weapons,
      insanities: Array.isArray(data.insanities) ? data.insanities : base.insanities,
      relacoes: normalizeRelacoes(data.relacoes),
      cena: normalizeCena(data.cena),
      paranormalPowers: Array.isArray(data.paranormalPowers) ? data.paranormalPowers : base.paranormalPowers,
      attributes: {
        físico: resolveAttributeDie('físico') ?? base.attributes.físico,
        mental: resolveAttributeDie('mental') ?? base.attributes.mental,
        emoção: resolveAttributeDie('emoção') ?? base.attributes.emoção,
      },
      // Lista presente (mesmo vazia) substitui a padrão; ausente usa a padrão
      skills: syncCartasNex(
        syncCartaVocacao(Array.isArray(data.skills) ? loadedSkills : base.skills, vocacaoSalva.vocation, makeCarta),
        normalizeNex(data.nex),
        makeCarta,
      ),
      pericias: loadedPericias.pericias,
      legacyPericias,
      rituals: Array.isArray(data.rituals) ? loadedRituals : base.rituals,

      pavor: {
        active: Boolean((data as any).pavor?.active),
        source: ['fobia', 'sanidade'].includes((data as any).pavor?.source) ? (data as any).pavor.source : 'insanidade',
        die: Number((data as any).pavor?.die) || undefined,
        sceneUsed: Boolean((data as any).pavor?.sceneUsed ?? (data as any).pavor?.active),
      },
      ...normalizeVitality({ ...(data as any), hp: data.hp ?? base.hp }, base.hp.max),
      profile: normalizeProfile((data as any).profile),
    });

    setCharacter(next);

    // Ficha da nuvem: guarda id/revisão; o estado carregado conta como "já salvo"
    if (cloudId) {
      rememberCloud(
        cloudId,
        cloudMeta?.revision ?? null,
        cloudMeta?.updated_at ?? new Date().toISOString(),
        JSON.stringify(serializeCharacter(next))
      );
    }
  };

  const armor = armorSummary(character.inventory);

  const handleSpendArmor = () => {
    const before = character.inventory;
    setCharacter((prev) => ({ ...prev, inventory: spendArmorPoint(prev.inventory) }));
    toast('Ponto de armadura gasto', {
      action: { label: 'Desfazer', onClick: () => setCharacter((prev) => ({ ...prev, inventory: before })) },
    });
  };

  return (
    <div className="min-h-screen bg-background text-white font-mono overflow-hidden flex flex-col relative scrollbar-hide">
      {/* Pavor ativo: shader gradient animado por trás da ficha */}
      <PavorGradient active={!!pavorDie} />
      {/* Header */}
      <div className="border-b-2 border-primary bg-background p-2 md:p-4 flex-shrink-0 space-y-2 md:space-y-3 overflow-y-auto max-h-screen md:max-h-none scrollbar-hide">
        <div className="flex justify-between items-center relative">
          <h1 className="font-display text-2xl md:text-4xl text-primary">ORDEM DA VERDADE</h1>
          <button
            onClick={() => setShowSettings(!showSettings)}
            className={`p-2 transition-colors ${showSettings ? 'text-primary' : 'text-primary/50 hover:text-primary'}`}
            title="Configurações"
          >
            <Settings size={24} />
          </button>

          {showSettings && (
            <div className="absolute top-12 right-0 z-50 bg-black border-2 border-primary p-4 shadow-[0_0_15px_rgba(255,23,68,0.3)] w-[340px] max-h-[80vh] overflow-y-auto flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <span className="text-primary font-bold uppercase text-xs">Configurações</span>
                <button onClick={() => setShowSettings(false)} className="text-primary/50 hover:text-primary">
                  <X size={16} />
                </button>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between border border-primary/20 p-2">
                  <span className="text-primary font-bold uppercase text-xs">Auto-Save na Nuvem</span>
                  <button
                    onClick={toggleAutoSave}
                    className={`flex items-center justify-center w-12 h-6 border ${autoSaveEnabled ? 'border-primary bg-primary/20 text-primary' : 'border-primary/50 text-primary/50 hover:border-primary'} transition-all text-xs font-bold`}
                  >
                    {autoSaveEnabled ? 'ON' : 'OFF'}
                  </button>
                </div>
              </div>

              <div className="border-t border-primary/20 pt-4 space-y-2">
                <div className="text-primary font-bold uppercase text-xs mb-2">Simulações</div>
                <div className="flex gap-2">
                  <button
                    onClick={() => {
                      setPendingRoll({
                        id: Date.now(),
                        periciaName: 'Teste Aleatório',
                        attributeLabel: 'Atributo',
                        trainingLabel: 'Simulação',
                        attributeValue: 8,
                        trainingDie: 8,
                        forceInterference: 20
                      });
                      setShowSettings(false);
                    }}
                    className="flex-1 py-2 text-[10px] uppercase font-bold border border-yellow-500 text-yellow-500 hover:bg-yellow-500/20 transition-colors"
                  >
                    Simular Crítico
                  </button>
                  <button
                    onClick={() => {
                      setPendingRoll({
                        id: Date.now(),
                        periciaName: 'Teste Aleatório',
                        attributeLabel: 'Atributo',
                        trainingLabel: 'Simulação',
                        attributeValue: 8,
                        trainingDie: 8,
                        forceInterference: 1
                      });
                      setShowSettings(false);
                    }}
                    className="flex-1 py-2 text-[10px] uppercase font-bold border border-red-500 text-red-500 hover:bg-red-500/20 transition-colors"
                  >
                    Simular Desastre
                  </button>
                </div>
              </div>

              <div className="border-t border-primary/20 pt-4 space-y-2">
                <div className="text-primary font-bold uppercase text-xs mb-2">Ações de Ficha</div>
                <SaveLoad
                  characterData={character}
                  getExportData={() => serializeCharacter(character)}
                  onLoadCharacter={handleLoadCharacter}
                  characterId={characterId}
                  onSaveToCloud={handleSaveToCloud}
                  onOpenManager={() => setIsManagerOpen(true)}
                  isCloudSaving={isCloudSaving}
                  lastCloudSave={lastCloudSave}
                  hideCloud={true}
                />
              </div>
            </div>
          )}
        </div>
        <div className="w-full md:pr-4" {...secao('topo')}>
          <IdentityHeader
            name={character.name}
            onNameChange={(name) => setCharacter((prev) => ({ ...prev, name }))}
            nivel={levelUp.modo === 'desfazer' ? visivel.nivel : character.nivel}
            onNivelChange={(nivel) => setCharacter((prev) => sincronizarBonusVocacao({ ...prev, nivel }))}
            porCriar={!character.progressao.criada}
            onLevelUp={abrirLevelUp}
            vocation={visivel.vocation}
            vocacaoEscolha={visivel.vocacaoEscolha}
            onVocacaoChange={handleVocacaoChange}
            ocupacao={character.ocupacao}
            onOcupacaoChange={(ocupacao) => setCharacter((prev) => ({ ...prev, ocupacao }))}
            profileId={visivel.profile.id}
            onSelectProfile={handleSelectProfile}
          />

          {/* Save/Load Buttons (Cloud Only) */}
          <SaveLoad
            characterData={character}
            getExportData={() => serializeCharacter(character)}
            statusMessage={cloudStatusMessage}
            onLoadCharacter={handleLoadCharacter}
            characterId={characterId}
            onSaveToCloud={handleSaveToCloud}
            onOpenManager={() => setIsManagerOpen(true)}
            isCloudSaving={isCloudSaving}
            lastCloudSave={lastCloudSave}
            hideJson={true}
          />
        </div>

        {/* Vitalidade + cérebro do perfil - empilha no celular */}
        <div className="flex flex-col md:flex-row gap-2 md:gap-4 mt-4">
          <div className="flex-1 min-w-0" {...secao('vida')}>
            <VitalStats
              espera={esperaLevelUp}
              nivel={
                levelUp.vida && {
                  ...levelUp.vida,
                  atual:
                    levelUp.modo === 'criar'
                      ? levelUp.vida.antes
                      : { pv: character.hp.current, pd: character.sanity.current },
                }
              }
              vitality={pickVitality(visivel)}
              vitalityHandlers={vitalityHandlers}
              armor={armor}
              onSpendArmor={handleSpendArmor}
              sanity={visivel.sanity}
              onSanityChange={(field, value) => handleVitalChange('sanity', field, value)}
              cenaAtual={character.cena?.tipo ?? null}
              onNovaCena={handleNewScene}
              onEncerrarCena={handleEndScene}
              fervura={temPoder(character.nex, 'sangue.fervente') ? (fervendo ? 'fervendo' : 'repouso') : undefined}
            />
          </div>
          {/* Perfil: o cérebro acende com o recurso. No desktop ocupa a altura da
              caixa de vitalidade ao lado (textos dos cantos alinhados com ela). */}
          <div className="w-full md:w-72 md:pr-4 flex-shrink-0 flex" {...secao('cerebro')}>
            <NeuralProfile
              profile={visivel.profile}
              coreRank={levelUp.ativo ? getCoreRank(visivel.profile, visivel.skills) : coreRank}
              skills={visivel.skills}
              pd={visivel.sanity.current}
              onChange={(next) => setCharacter((prev) => ({ ...prev, profile: next }))}
              pv={visivel.hp.current}
              onSpendPD={spendPD}
              onGainPD={gainPD}
              onNovaRodada={passarRodada}
              onSpendPV={spendPV}
            />
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex flex-col md:flex-row flex-1 gap-2 md:gap-4 p-2 md:p-4 overflow-hidden pr-0">
        {/* Left Column - Attributes */}
        <div className="flex-shrink-0 w-full md:w-40 overflow-y-auto pb-8 relative [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden" {...secao('atributos')}>
          <h2 className="font-display text-2xl leading-[0.75] text-primary uppercase text-center mb-6 md:mb-7">Atributos</h2>
          <div className="grid grid-cols-3 md:grid-cols-1 gap-2 md:gap-4">
            {ATTRIBUTE_KEYS.map((attr) => (
              <AttributeHexagon
                key={attr}
                attribute={attr}
                value={visivel.attributes[attr]}
                nivel={levelUp.atributo(attr)}
                onNivel={(sentido) => levelUp.tocarAtributo(attr, sentido)}
                dadoMax={patamarVisivel.dadoAtributo}
                dieColor={pavorDie ? PAVOR_THEME_COLOR : '#ff1744'}
                onChange={(val) => handleAttributeChange(attr, val)}
              />
            ))}
          </div>
        </div>

        {/* Center Column - Skills & Pericias */}
        <div className="flex-1 flex flex-col min-w-0 gap-2 md:gap-4 md:ml-3">
          {/* Pericias Section */}
          <div className="flex flex-col flex-shrink-0" {...secao('pericias')}>
            <Pericias
              nivel={
                levelUp.foco?.[0] === 'pericias'
                  ? { info: levelUp.pericia, tocar: levelUp.tocarPericia, soMarcar: levelUp.etapa === 'escolhaVocacao' }
                  : null
              }
              pericias={periciasVisiveis}
              dadoMax={patamarVisivel.dadoPericia}
              perito={peritoVisivel}
              onSetTraining={handleSetPericiaTraining}
              onSetField={handleSetPericiaField}
              onRollPericia={handleRollPericia}
              relacoes={character.relacoes}
              onRelacoesChange={updateRelacoes}
              cena={character.cena}
              atributos={{
                físico: getEffectiveAttributeValue('físico'),
                mental: getEffectiveAttributeValue('mental'),
                emoção: getEffectiveAttributeValue('emoção'),
              }}
              visto={visto}
              ultimoTeste={ultimoTeste}
              onCenaChange={updateCena}
              onRolarTeste={(id, opcoes) =>
                handleRollPericia(
                  id,
                  opcoes?.atributo ?? findPericiaDefinition(id)?.attribute ?? 'físico',
                  opcoes?.bonus,
                  opcoes?.passos,
                  opcoes?.subirPasso,
                )
              }
              onDano={handleDamage}
              onEncerrarCena={handleEndScene}
            />
          </div>

          {/* Skills Section - Fixed Height with Scroll */}
          <div className="flex-1 flex flex-col min-h-0" {...secao('habilidades')}>
            <div className="flex items-center justify-between mb-2 flex-shrink-0">
              <h2 className="font-display text-2xl leading-[0.75] text-primary uppercase">HABILIDADES</h2>
              {!escolhaDeCartas && (
                <button
                  onClick={() => setIsAbilityPickerOpen(true)}
                  className="btn-occult text-xs px-2 py-1"
                  title="Escolher uma carta de habilidade (do perfil ou em branco)"
                >
                  + HABILIDADE
                </button>
              )}
            </div>
            {escolhaDeCartas ? (
              <CartasEscolha
                key={levelUp.etapa}
                espera={esperaLevelUp}
                grupos={escolhaDeCartas}
                escolhida={levelUp.cartaEscolhida}
                onEscolher={levelUp.escolherCarta}
                onConfirmado={levelUp.ativo && cartaConfirmada?.etapa === levelUp.etapa ? aposImpacto : null}
                vazio={character.profile.id ? 'Tudo do seu perfil já está no máximo.' : 'Escolha um perfil no topo da ficha para treinar.'}
              />
            ) : (
              <SkillsList
                sangue={sangueNaFicha}
                morte={morteNaFicha}
                conhecimento={conhecimentoNaFicha}
                energia={energiaNaFicha}
                vocacaoNaFicha={{ patamar: patamarVisivel, escolha: visivel.vocacaoEscolha }}
                skills={visivel.skills}
                onUpdateSkill={handleUpdateSkill}
                onDeleteSkill={handleDeleteSkill}
                onReorderSkills={handleReorderSkills}
                onSetSkillRank={handleSetSkillRank}
              />
            )}
            <SkillCardPicker
              open={isAbilityPickerOpen}
              onOpenChange={setIsAbilityPickerOpen}
              profileId={character.profile.id}
              knownAbilityIds={knownAbilityIds}
              onPickAbility={handleAddProfileAbility}
              onPickBlank={handleAddSkill}
            />
          </div>
        </div>

        {/* Right Column - Dice */}
        {/* No desktop a coluna não dita a altura da linha: rola por dentro */}
        <div ref={diceRollerRef} className="flex-shrink-0 w-full md:w-56 md:relative" {...secao('dados')}>
          <div className="md:absolute md:inset-0 md:pr-4 md:overflow-y-auto scrollbar-hide">
          <DiceRoller
            rollRequest={delayedRoll}
            damageRollRequest={delayedDamageRoll}
            onTestResult={setUltimoTeste}
            onPavorOvercome={handleEndPavor}
            onEmbracePavor={handleEmbracePavor}
            canEmbracePavor={character.sanity.current >= PAVOR_EMBRACE_COST}
            profileTools={diceProfileTools}
            fervendo={fervendo}
            golpeDeSorte={temPoder(character.nex, 'energia.sorte')}
            trocaDeDado={trocaDeDado}
            onTesteNaMesa={setTesteNaMesa}
          />
          </div>
        </div>
      </div>

      {noEscuro && deOlhosFechados && (
        <NoEscuro
          faces={[visto?.atributo === 'mental' ? visto.faces : getEffectiveAttributeValue('mental'), getPericiaDie(pericias, 'percepcao'), DADO_DA_VISAO]}
          teste={testeNaMesa}
          onRolar={() => handleRollPericia('percepcao', 'mental')}
          onVerFicha={() => setNoEscuro(false)}
          onAbrirOlhos={() => {
            setNoEscuro(false);
            updateConhecimento((c) => ({ ...c, olhosFechados: false }));
          }}
        />
      )}

      {levelUp.ativo && (
        <>
          {/* folga para a faixa não cobrir o fim da ficha */}
          <div className="h-40 md:h-28 flex-shrink-0" aria-hidden />
          <LevelUpDock
            lv={levelUp}
            espera={esperaLevelUp}
            ficha={character}
            onSeguir={seguirLevelUp}
            onPularCriacao={() => {
              setCharacter((prev) => ({ ...prev, progressao: { ...prev.progressao, criada: true } }));
              levelUp.cancelar();
            }}
          />
        </>
      )}
      {abertura && (
        <AberturaNivel
          abertura={abertura}
          onEscuro={() => levelUp.iniciar(abertura.modo)}
          onFim={() => setAbertura(null)}
        />
      )}
      <AnimatePresence>
        {momento && <MomentoNivel key={momento.para} momento={momento} onFim={() => setMomento(null)} />}
      </AnimatePresence>

      {/* Character Manager Modal */}
      <CharacterManager
        isOpen={isManagerOpen}
        onClose={() => setIsManagerOpen(false)}
        onOpenCharacter={handleOpenFromCloud}
        onCreateNew={handleCreateNew}
        currentCharacterId={characterId}
      />

      {/* Inventory Panel - Retractable Sidebar */}
      <InventoryPanel
        isOpen={openSidebar === 'inventory'}
        showToggle={!levelUp.ativo && openSidebar !== 'insanity' && openSidebar !== 'rituals'}
        onToggle={() => setOpenSidebar(prev => prev === 'inventory' ? null : 'inventory')}
        inventory={character.inventory}
        mainContainer={character.mainContainer || 'mochila_simples'}
        fisico={getAttributeStep(character.attributes.físico)}
        onAddItem={handleAddInventoryItem}
        onUpdateItem={handleUpdateInventoryItem}
        onUpdateMainContainer={(container) => setCharacter(prev => ({ ...prev, mainContainer: container }))}
        inventoryMode={character.inventoryMode ?? 'livre'}
        riqueza={character.riqueza}
        onChangeRiqueza={(nivel) => setCharacter((prev) => ({ ...prev, riqueza: nivel }))}
        notebook={character.caderno}
        onChangeNotebook={(text) => setCharacter((prev) => ({ ...prev, caderno: text }))}
        onChangeInventoryMode={(mode) => setCharacter(prev => ({ ...prev, inventoryMode: mode }))}
        onDeleteItem={handleDeleteInventoryItem}
        onLowerAmmo={() => setCharacter((prev) => ({ ...prev, inventory: lowerAmmo(prev.inventory, prev.weapons) }))}
        onRaiseAmmo={() => setCharacter((prev) => ({ ...prev, inventory: raiseAmmo(prev.inventory, prev.weapons) }))}
        weapons={character.weapons}
        onUpdateWeapon={handleUpdateWeapon}
        onAddWeapon={handleAddWeapon}
        onDeleteWeapon={handleDeleteWeapon}
        onToggleWeaponActive={handleToggleWeaponActive}
        onEquipWeaponInHand={(weaponId, hand) => setCharacter((prev) => ({ ...prev, weapons: equipWeaponInHand(prev.weapons, weaponId, hand) }))}
        onRollWeaponTest={handleRollWeaponTest}
        onCloseMenu={() => setOpenSidebar(null)}
      />

      <SanityTestDialog
        open={sanityTestOpen}
        onOpenChange={setSanityTestOpen}
        sanity={character.sanityReserve}
        onBet={handleSanityBet}
      />

      {/* Insanity Panel - Second Retractable Sidebar */}
      <InsanityPanel
        isOpen={openSidebar === 'insanity'}
        showToggle={!levelUp.ativo && openSidebar !== 'inventory' && openSidebar !== 'rituals'}
        onToggle={toggleInsanityPanel}
        insanities={character.insanities}
        onInsanityAdd={handleAddInsanity}
        onInsanityRemove={handleRemoveInsanity}
        onInsanityUpdate={handleUpdateInsanity}
        onInsanityInvoke={handleInvokeInsanity}
        sanity={character.sanityReserve}
        onGradeChange={handleSanityGradeChange}
        onOpenSanityTest={() => setSanityTestOpen(true)}
        onSpendBet={handleSanityBet}
        onForceLimit={handleForceLimit}
        onAutoFail={handleSanityAutoFail}
        onRecover={handleSanityRecover}
        pavorDie={pavorDie}
        pavorAvailable={pavorAvailable}
        onActivatePavor={() => {
          handleActivatePavor('insanidade');
          setOpenSidebar(null);
        }}
        onEndPavor={() => {
          handleClearPavor();
          setOpenSidebar(null);
        }}
        pavorSource={character.pavor?.source ?? 'insanidade'}
      />

      <RitualsPanel
        isOpen={openSidebar === 'rituals'}
        showToggle={!levelUp.ativo && openSidebar !== 'inventory' && openSidebar !== 'insanity'}
        onToggle={toggleRitualsPanel}
        rituals={character.rituals}
        onAddRitual={handleAddRitual}
        onUpdateRitual={handleUpdateRitual}
        onSetRitualVersion={handleSetRitualVersion}
        onRemoveRitual={handleRemoveRitual}
        onConjureRitual={handleStartConjuration}
        activeConjuration={pokerConjureState}
        suspendedConjurations={suspendedConjurations}
        onResumeConjuration={handleResumeConjuration}
        onForceShowdown={handleForceShowdown}
        onCancelConjuration={handleCancelConjuration}
        onReleaseRitual={handleReleaseRitual}
        lastConjuredEffect={lastConjuredEffect}
        onClearLastEffect={() => setLastConjuredEffect(null)}
        fichaNex={character}
        onSubirNex={() => setCharacter(subirNex)}
        onRecuarNex={() => setCharacter((prev) => comCartasNex(recuarNex(prev)))}
        onAprenderPoder={(poder) => setCharacter((prev) => comCartasNex(aprenderPoder(prev, poder)))}
      />

      {isConjurationOverlayOpen && pokerConjureState && (
        <ConjurationOverlay
          state={pokerConjureState as any}
          setState={setPokerConjureState as any}
          ritualName={
            character.rituals.find(r => r.id === pokerConjureState.ritualId)
              ?.versions[character.rituals.find(r => r.id === pokerConjureState.ritualId)?.activeVersion || 0]?.name || 'Ritual'
          }
          ritualCircle={
            character.rituals.find(r => r.id === pokerConjureState.ritualId)
              ?.versions[character.rituals.find(r => r.id === pokerConjureState.ritualId)?.activeVersion || 0]?.circle || '1'
          }
          ritualType={
            (character.rituals.find(r => r.id === pokerConjureState.ritualId)
              ?.versions[character.rituals.find(r => r.id === pokerConjureState.ritualId)?.activeVersion || 0]?.type || 'suporte') as any
          }
          isRetained={
            character.rituals.find(r => r.id === pokerConjureState.ritualId)
              ?.versions[character.rituals.find(r => r.id === pokerConjureState.ritualId)?.activeVersion || 0]?.retained || false
          }
          ocultismoDie={getPericiaDie(pericias, PERICIA_IDS.rituais)}
          mental={getAttributeStep(character.attributes.mental)}
          emocao={getAttributeStep(character.attributes.emoção)}
          getRollConfig={(attr) => {
            const attributeValue = getEffectiveAttributeValue(attr);
            const trainingDie = getPericiaDie(pericias, PERICIA_IDS.rituais);
            return {
              attributeValue,
              trainingDie,
              wasSwapped: false,
              realAttribute: attr
            };
          }}
          onClose={() => setIsConjurationOverlayOpen(false)}
          onConclude={handleCancelConjuration}
          onSuspend={handleSuspendConjuration}
        />
      )}
    </div>
  );
}
