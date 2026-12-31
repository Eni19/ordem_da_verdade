import { Minus, Plus } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import anime from 'animejs';
import { AnimatePresence, motion } from 'framer-motion';
import VitalityTracker, { type VitalityHandlers } from './VitalityTracker';
import type { VitalityState } from '@/utils/vitality';
import type { CenaTipo } from '@/utils/cena';
import { SceneButton, ScenePicker } from './SceneButton';
import ArmorPoints from './ArmorPoints';
import BarraLevel, { useContagem } from './levelup/BarraLevel';
import type { VidaNoLevel } from './levelup/useLevelUp';
import { DISTRIBUICOES, type DistribuicaoId } from '@/utils/levelUp';

interface VitalStatsProps {
  /** Segundos até as opções do level up entrarem. */
  espera?: number;
  /** Criação e level up: `vitality` e `sanity` já vêm com o ganho; aqui, de onde partiram. */
  nivel?: (VidaNoLevel & { atual: { pv: number; pd: number } }) | null;
  vitality: VitalityState;
  vitalityHandlers: VitalityHandlers;
  /** Pontos de armadura das proteções equipadas. */
  armor: { current: number; max: number };
  onSpendArmor: () => void;
  sanity: { current: number; max: number };
  onSanityChange: (field: 'current' | 'max', value: number) => void;
  cenaAtual: CenaTipo | null;
  onNovaCena: (tipo: CenaTipo) => void;
  onEncerrarCena: () => void;
  /** Sangue fervente na barra de PV; ausente = o personagem não tem o poder. */
  fervura?: 'repouso' | 'fervendo';
}

export default function VitalStats({
  espera = 0,
  nivel,
  vitality: vitalidade,
  vitalityHandlers,
  armor,
  onSpendArmor,
  sanity: determinacao,
  onSanityChange,
  cenaAtual,
  onNovaCena,
  onEncerrarCena,
  fervura,
}: VitalStatsProps) {
  // no level up os números contam até o novo valor
  const contando = !!nivel;
  const vitality = {
    ...vitalidade,
    hp: {
      current: useContagem(vitalidade.hp.current, contando),
      max: useContagem(vitalidade.hp.max, contando),
    },
  };
  const sanity = {
    current: useContagem(determinacao.current, contando),
    max: useContagem(determinacao.max, contando),
  };
  const [escolhendoCena, setEscolhendoCena] = useState(false);
  const sanityPercent = sanity.max > 0 ? (sanity.current / sanity.max) * 100 : 0;

  const sanityBarRef = useRef<HTMLDivElement>(null);
  const prevSanityRef = useRef(sanity.current);

  useEffect(() => {
    if (sanity.current < prevSanityRef.current && sanityBarRef.current) {
      anime({
        targets: sanityBarRef.current,
        backgroundColor: ['#93c5fd', '#1E3A8A'], // flash light blue when taking mental damage
        duration: 800,
        easing: 'easeOutElastic(1, .8)'
      });
    } else if (sanity.current > prevSanityRef.current && sanityBarRef.current) {
      anime({
        targets: sanityBarRef.current,
        backgroundColor: ['#3b82f6', '#1E3A8A'], // flash stronger blue when healing
        duration: 800,
        easing: 'easeOutExpo'
      });
    }
    prevSanityRef.current = sanity.current;
  }, [sanity.current]);



  return (
    <div className="card-occult relative space-y-3">
      <div className="space-y-3" inert={contando}>
      {/* Vitalidade: PV */}
      <VitalityTracker
        vitality={vitality}
        {...vitalityHandlers}
        fervura={fervura}
        armadura={armor.max > 0 ? <ArmorPoints {...armor} onSpend={onSpendArmor} /> : undefined}
        aside={contando ? undefined : <SceneButton atual={cenaAtual} onAbrir={() => setEscolhendoCena(true)} />}
        barra={
          nivel && (
            <BarraLevel atual={nivel.atual.pv} antes={nivel.antes.pv} depois={vitalidade.hp.max} escala={nivel.escala.pv} cor="var(--primary)" brilho="#ff8fa6" />
          )
        }
      />
      <ScenePicker
        open={escolhendoCena}
        atual={cenaAtual}
        onEncerrar={() => {
          setEscolhendoCena(false);
          onEncerrarCena();
        }}
        onFechar={() => setEscolhendoCena(false)}
        onEscolher={(tipo) => {
          setEscolhendoCena(false);
          onNovaCena(tipo);
        }}
      />

      {/* Determinação */}
      <div className="space-y-1">
        <div className="flex justify-between items-center">
          <label className="font-display text-lg leading-none text-primary uppercase block">Determinação</label>
        </div>
        <div className="flex justify-between items-end w-full">
          <div className="flex gap-1 items-center">
            <div className="flex flex-col gap-1">
              <button
                onClick={() => onSanityChange('current', sanity.current + 1)}
                className="btn-occult p-0.5 h-6 w-6 flex items-center justify-center"
                aria-label="Aumentar determinação atual"
              >
                <Plus size={10} />
              </button>
              <button
                onClick={() => onSanityChange('current', Math.max(0, sanity.current - 1))}
                className="btn-occult p-0.5 h-6 w-6 flex items-center justify-center"
                aria-label="Diminuir determinação atual"
              >
                <Minus size={10} />
              </button>
            </div>
            <input
              type="number"
              value={sanity.current}
              onChange={(e) => onSanityChange('current', parseInt(e.target.value) || 0)}
              style={{ fontWeight: 700, fontFamily: "'Roboto Mono', monospace" }}
              className="w-12 h-10 bg-input border-2 border-primary text-primary text-center focus:outline-none focus:ring-2 focus:ring-primary text-sm p-1"
              min="0"
            />
            <span className="text-xs text-muted-foreground">/</span>
            <input
              type="number"
              value={sanity.max}
              onChange={(e) => onSanityChange('max', parseInt(e.target.value) || 0)}
              style={{ fontWeight: 700, fontFamily: "'Roboto Mono', monospace" }}
              className="w-12 h-10 bg-input border-2 border-primary text-primary text-center focus:outline-none focus:ring-2 focus:ring-primary text-sm p-1"
              min="0"
            />
          </div>

        </div>

        {nivel ? (
          <div className="pt-4">
            <BarraLevel atual={nivel.atual.pd} antes={nivel.antes.pd} depois={determinacao.max} escala={nivel.escala.pd} cor="#1E3A8A" brilho="#7fb0ff" />
          </div>
        ) : (
          <div className="w-full bg-black border border-primary h-3 overflow-hidden">
            <div
              ref={sanityBarRef}
              className="h-full transition-all duration-300 bg-[#1E3A8A]"
              style={{ width: `${sanityPercent}%` }}
            />
          </div>
        )}
      </div>
      </div>

      <AnimatePresence initial={false}>
        {nivel?.escolher && (
          // só a saída é do framer: visível é o estado normal, a entrada é CSS (.lvl-opcoes)
          <motion.div
            key="distribuicao"
            className="overflow-hidden"
            initial={false}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0, transition: { duration: 0.3 } }}
          >
            <OpcoesDistribuicao espera={espera} escolhida={nivel.distribuicao} onEscolher={nivel.escolher} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** Forte, Equilibrado e Resoluto: abrem espaço na caixa e entram um a um. */
function OpcoesDistribuicao({
  espera,
  escolhida,
  onEscolher,
}: {
  espera: number;
  escolhida: DistribuicaoId | null;
  onEscolher: (id: DistribuicaoId) => void;
}) {
  // o atraso é o da montagem: se mudasse no meio, a animação recomeçaria
  const [atraso] = useState(espera);
  return (
    <div className="lvl-opcoes" style={{ animationDelay: `${atraso}s` }}>
      <div className="grid min-h-0 grid-cols-3 gap-2 pt-1" role="radiogroup" aria-label="Distribuição de PV e PD">
        {DISTRIBUICOES.map((d, i) => {
          const marcada = escolhida === d.id;
          return (
            <button
              key={d.id}
              type="button"
              role="radio"
              aria-checked={marcada}
              onClick={() => onEscolher(d.id)}
              style={{ animationDelay: `${atraso + 0.15 + i * 0.08}s` }}
              className={`lvl-opcao border-2 border-primary px-1 py-2.5 text-center transition-colors ${marcada ? 'bg-primary text-black' : 'bg-black text-white hover:bg-primary/25'}`}
            >
              <span className="block font-display text-xl md:text-2xl uppercase leading-none">{d.nome}</span>
              <span className="mt-1.5 block font-mono text-xs font-bold leading-tight">
                +{d.pv} PV <span className="inline-block">+{d.pd} PD</span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
