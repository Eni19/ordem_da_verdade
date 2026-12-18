import { useState, useEffect, useRef } from 'react';
import anime from 'animejs';
import { AnimatePresence, motion } from 'framer-motion';
import { PERICIA_DICE } from '@/utils/dice';
import { findPericiaDefinition, findPericiaField, type PericiaAttribute } from '@/data/pericias';
import RelationsSection from './RelationsSection';
import { ARTE_RELACOES, mascara } from './RelationsArt';
import type { Relacao } from '@/utils/relacoes';
import type { Cena, ResultadoTeste } from '@/utils/cena';
import StealthPanel from './StealthPanel';

type AttributeKey = PericiaAttribute;

interface Pericia {
  id: string;
  name: string;
  training: number; // faces do dado da perícia (4 = destreinado … 12)
  field?: string; // Aptidão / Ofício: campo escolhido
}

interface PericiasProps {
  pericias: Pericia[];
  onSetTraining: (id: string, training: number) => void;
  onSetField: (id: string, field: string | undefined) => void;
  onRollPericia: (id: string, attribute: AttributeKey, bonusDiceSides?: number[]) => void;
  relacoes: Relacao[];
  onRelacoesChange: (update: (relacoes: Relacao[]) => Relacao[]) => void;
  cena: Cena | null;
  ultimoTeste: ResultadoTeste | null;
  onCenaChange: (update: (cena: Cena) => Cena) => void;
  /** Rola a perícia com o atributo-base e devolve o id do teste. */
  onRolarTeste: (periciaId: string) => number;
  onEncerrarCena: () => void;
}

const ATTRIBUTE_OPTIONS: Array<{ value: AttributeKey; label: string; short: string }> = [
  { value: 'físico', label: 'Físico', short: 'FÍS' },
  { value: 'mental', label: 'Mente', short: 'MEN' },
  { value: 'emoção', label: 'Emoção', short: 'EMO' },
];

// Menu de rolagem aberto: atributo e dados extras escolhidos antes de rolar
interface PendingPericiaRoll {
  periciaId: string;
  bonusDice: number[];
}

const BONUS_DICE = [4, 6, 8, 10, 12] as const;
const MAX_BONUS_DICE = 4;

const TRAINING_OPTIONS: Array<{ value: number; label: string }> = PERICIA_DICE.map((die) => ({
  value: die,
  label: `1d${die}`, // d4 = sem treino (o nome da perícia fica apagado)
}));

function PericiaRow({
  pericia,
  pendingRoll,
  setPendingRoll,
  isAffected,
  compacta,
  onSetTraining,
  onSetField,
  onRollPericia,
}: {
  pericia: Pericia;
  pendingRoll: PendingPericiaRoll | null;
  setPendingRoll: React.Dispatch<React.SetStateAction<PendingPericiaRoll | null>>;
  isAffected: boolean;
  compacta: boolean; // com a cena ao lado, a coluna fica estreita também nas telas largas
  onSetTraining: (id: string, training: number) => void;
  onSetField: (id: string, field: string | undefined) => void;
  onRollPericia: (id: string, attribute: AttributeKey, bonusDiceSides?: number[]) => void;
}) {
  const definition = findPericiaDefinition(pericia.id);
  const baseAttribute = definition?.attribute ?? 'físico';
  const baseOption = ATTRIBUTE_OPTIONS.find((o) => o.value === baseAttribute)!;
  const isRollMenuActive = pendingRoll?.periciaId === pericia.id;
  const untrained = pericia.training <= 4;
  const field = findPericiaField(definition, pericia.field);

  return (
    <div
      data-pericia-id={pericia.id}
      title={field ? `${definition?.description} ${field.name}: ${field.description}` : definition?.description}
      className={`group px-1 py-0.5 space-y-1 flex-shrink-0 relative transition-colors ${
        isAffected
          ? `fear-affected-skill shadow-[0_0_10px_rgba(168,85,247,0.3)] ${
              isRollMenuActive ? 'bg-purple-500' : 'bg-purple-950/20 hover:bg-purple-900/40'
            }`
          : isRollMenuActive
            ? 'bg-primary'
            : 'hover:bg-primary'
      }`}
    >
      <div className="flex items-center gap-2 lg:gap-1.5 relative z-10">
        <div
          className={`flex-1 min-w-0 flex items-center gap-1.5 px-1 h-7 transition-colors duration-200 ${
            isRollMenuActive ? 'text-black' : 'text-primary group-hover:text-black'
          } ${untrained && !isRollMenuActive ? 'opacity-60 group-hover:opacity-100' : ''}`}
        >
          {definition?.fields ? (
            <>
              {/* Aptidão/Ofício: o personagem escolhe UM campo */}
              <span className={`font-display text-base uppercase flex-shrink-0 lg:text-sm ${compacta ? '' : 'xl:text-base'}`} title={definition.name}>
                {/* nas duas colunas estreitas (lg) o nome vira sigla para sobrar espaço ao campo */}
                <span className={`lg:hidden ${compacta ? '' : 'xl:inline'}`}>{definition.name}</span>
                <span className={`hidden lg:inline ${compacta ? '' : 'xl:hidden'}`}>{definition.name.slice(0, 3)}.</span>
              </span>
              <select
                value={pericia.field ?? ''}
                onChange={(e) => onSetField(pericia.id, e.target.value || undefined)}
                aria-label={`Campo de ${definition.name}`}
                className="min-w-0 flex-1 bg-transparent font-mono text-xs lg:text-[11px] xl:text-xs uppercase outline-none cursor-pointer"
              >
                <option value="" className="bg-black text-primary">— campo —</option>
                {definition.fields.map((f) => (
                  <option key={f.id} value={f.id} className="bg-black text-primary">
                    {f.name}
                  </option>
                ))}
              </select>
            </>
          ) : (
            <span className={`font-display text-base uppercase truncate lg:text-sm ${compacta ? '' : 'xl:text-base'}`} title={pericia.name}>
              {pericia.name}
            </span>
          )}
          <span
            className={`ml-auto text-[10px] font-mono font-bold tracking-wider flex-shrink-0 lg:hidden ${compacta ? '' : 'xl:inline'}`}
            title={`Atributo-base: ${baseOption.label}`}
          >
            {baseOption.short}
          </span>
        </div>

        <div
          className={`w-14 sm:w-16 lg:w-12 flex-shrink-0 text-sm sm:text-base lg:text-sm h-7 transition-colors duration-200 relative overflow-hidden ${
            isRollMenuActive ? 'text-black' : 'text-primary group-hover:text-black'
          }`}
        >
          <select
            value={pericia.training}
            onChange={(e) => onSetTraining(pericia.id, Number(e.target.value))}
            aria-label={`Treino de ${pericia.name}`}
            className="w-full bg-transparent h-full outline-none"
          >
            {TRAINING_OPTIONS.map((option) => (
              <option key={option.value} value={option.value} className="bg-black text-primary">
                {option.label}
              </option>
            ))}
          </select>
        </div>

        <button
          onClick={() =>
            setPendingRoll((prev) => (prev?.periciaId === pericia.id ? null : { periciaId: pericia.id, bonusDice: [] }))
          }
          className={`w-16 sm:w-20 lg:w-14 flex-shrink-0 h-7 font-bold uppercase text-sm sm:text-base lg:text-sm border-2 transition-all ${
            isRollMenuActive
              ? 'bg-black text-primary border-black hover:bg-black hover:text-primary'
              : 'bg-primary text-black border-primary group-hover:bg-black group-hover:text-primary group-hover:border-black hover:bg-black hover:text-primary'
          }`}
        >
          Rolar
        </button>
      </div>

      {isRollMenuActive && (
        <div className="p-2 space-y-2 bg-black/80">
          {/* Dados extras: clique para adicionar; clique na etiqueta para remover */}
          <div className="flex items-center gap-1 flex-wrap">
            <span className="text-[10px] font-mono uppercase tracking-wider mr-1 text-primary/70">Dado extra</span>
            {BONUS_DICE.map((sides) => (
              <button
                key={sides}
                type="button"
                onClick={() =>
                  setPendingRoll((prev) =>
                    prev && prev.bonusDice.length < MAX_BONUS_DICE ? { ...prev, bonusDice: [...prev.bonusDice, sides] } : prev
                  )
                }
                disabled={pendingRoll.bonusDice.length >= MAX_BONUS_DICE}
                title={
                  pendingRoll.bonusDice.length >= MAX_BONUS_DICE ? `Limite de ${MAX_BONUS_DICE} dados extras` : `Somar 1d${sides} ao teste`
                }
                className="h-6 px-1.5 text-[11px] font-mono font-bold border transition-colors disabled:opacity-30 disabled:cursor-not-allowed border-primary/50 text-primary hover:bg-primary/20"
              >
                +d{sides}
              </button>
            ))}
            {pendingRoll.bonusDice.map((sides, index) => (
              <button
                key={index}
                type="button"
                onClick={() =>
                  setPendingRoll((prev) => (prev ? { ...prev, bonusDice: prev.bonusDice.filter((_, i) => i !== index) } : prev))
                }
                title="Remover este dado"
                className="h-6 px-1.5 text-[11px] font-mono font-bold bg-primary text-black"
              >
                d{sides} ×
              </button>
            ))}
          </div>
          {/* Atributo-base primeiro e destacado; o mestre pode pedir outro */}
          <div className="grid grid-cols-3 gap-2">
            {[baseOption, ...ATTRIBUTE_OPTIONS.filter((o) => o.value !== baseAttribute)].map((option) => {
              const isBase = option.value === baseAttribute;
              return (
                <button
                  key={option.value}
                  onClick={() => {
                    onRollPericia(pericia.id, option.value, pendingRoll.bonusDice);
                    setPendingRoll(null);
                  }}
                  title={isBase ? 'Atributo-base da perícia' : 'Outro atributo (se o mestre pedir)'}
                  className={`h-8 px-2 text-sm uppercase font-bold border transition-all ${
                    isBase
                      ? 'bg-primary text-black border-primary hover:bg-black hover:text-primary'
                      : 'bg-black text-primary/70 border-primary/50 hover:bg-primary hover:text-black'
                  }`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export default function Pericias({
  pericias,
  onSetTraining,
  onSetField,
  onRollPericia,
  relacoes,
  onRelacoesChange,
  cena,
  ultimoTeste,
  onCenaChange,
  onRolarTeste,
  onEncerrarCena,
}: PericiasProps) {
  const [pendingRoll, setPendingRoll] = useState<PendingPericiaRoll | null>(null);
  // As relações abrem no mesmo quadro, como outra aba (só pelo botão no fim da lista e pelo voltar)
  const [vista, setVista] = useState<'pericias' | 'relacoes'>('pericias');
  const dadosGuardados = relacoes.filter((r) => r.dadoPendente).map((r) => `+d${r.dadoPendente}`);

  const abrirRelacoes = () => {
    setPendingRoll(null);
    setVista('relacoes');
    // no celular o botão fica no fim da lista: sobe até o topo do quadro, onde as relações aparecem
    const card = containerRef.current;
    if (card && card.getBoundingClientRect().top < 0) card.scrollIntoView({ block: 'start', behavior: 'smooth' });
  };
  const half = Math.ceil(pericias.length / 2);
  const columns = [pericias.slice(0, half), pericias.slice(half)];
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    (anime as any).speed = 0.38;

    const createParticle = (el: HTMLElement) => {
      const particle = document.createElement('div');
      particle.className = 'absolute w-1 h-1 rounded-full pointer-events-none z-10';

      const border = Math.floor(Math.random() * 4);
      let startX = 0;
      let startY = 0;
      let angle = 0;

      if (border === 0) {
        startX = Math.random() * 100;
        startY = 0;
        angle = -Math.PI / 2 + (Math.random() - 0.5) * (Math.PI / 3);
      } else if (border === 1) {
        startX = 100;
        startY = Math.random() * 100;
        angle = (Math.random() - 0.5) * (Math.PI / 3);
      } else if (border === 2) {
        startX = Math.random() * 100;
        startY = 100;
        angle = Math.PI / 2 + (Math.random() - 0.5) * (Math.PI / 3);
      } else {
        startX = 0;
        startY = Math.random() * 100;
        angle = Math.PI + (Math.random() - 0.5) * (Math.PI / 3);
      }

      particle.style.left = `calc(${startX}% - 2px)`;
      particle.style.top = `calc(${startY}% - 2px)`;

      const colors = ['#c084fc', '#a855f7', '#d946ef', '#e879f9', '#818cf8', '#a78bfa'];
      const randomColor = colors[Math.floor(Math.random() * colors.length)];
      particle.style.backgroundColor = randomColor;

      el.appendChild(particle);

      const distance = 15 + Math.random() * 25;
      const tx = Math.cos(angle) * distance;
      const ty = Math.sin(angle) * distance;

      anime({
        targets: particle,
        translateX: tx,
        translateY: ty,
        opacity: [0.95, 0],
        scale: [Math.random() * 0.6 + 0.6, Math.random() * 2.0 + 1.0],
        duration: 700 + Math.random() * 800,
        easing: 'easeOutQuad',
        complete: () => {
          if (particle.parentNode) {
            particle.parentNode.removeChild(particle);
          }
        },
      });
    };

    const interval = setInterval(() => {
      if (!containerRef.current) return;
      const elements = containerRef.current.querySelectorAll('.fear-affected-skill');
      elements.forEach((el) => {
        createParticle(el as HTMLElement);
      });
    }, 150);

    return () => clearInterval(interval);
  }, []);

  const verRelacoes = vista === 'relacoes';
  const furtividade = cena?.tipo === 'furtividade' ? cena : null;

  // o botão da cena fica no topo da ficha: quando ela começa, traz o quadro para a tela
  const cenaId = furtividade?.id;
  const cenaVista = useRef(cenaId);
  useEffect(() => {
    if (cenaId && cenaId !== cenaVista.current) containerRef.current?.scrollIntoView({ block: 'start', behavior: 'smooth' });
    cenaVista.current = cenaId;
  }, [cenaId]);

  return (
    <div className="card-occult fur-quadro" ref={containerRef}>
      {/* Cena de furtividade: empurra as perícias e fica com um terço do quadro */}
      <div className="fur-vaga" data-aberta={!!furtividade}>
        {furtividade && (
          <StealthPanel
            key={furtividade.id}
            cena={furtividade}
            ultimoTeste={ultimoTeste}
            onChange={onCenaChange}
            onRolar={onRolarTeste}
            onEncerrar={onEncerrarCena}
          />
        )}
      </div>
      <div className={`relative flex-1 min-w-0 ${furtividade ? 'rel-compacta' : ''}`}>
        {/* Perícias: ficam no lugar (só invisíveis) enquanto as relações estão abertas, para o quadro não mudar de altura */}
        <div className={`flex flex-col gap-2 transition-[opacity,visibility] duration-200 ${verRelacoes ? 'opacity-0 invisible' : ''}`}>
          <div className="flex items-center justify-between flex-shrink-0">
            <h3 className="font-display text-2xl leading-[0.75] text-primary uppercase">Pericias</h3>
          </div>

          {/* Duas colunas a partir de lg (ordem alfabética desce a 1ª coluna e continua na 2ª); uma no celular */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-x-4 gap-y-0.5 items-start">
            {columns.map((column, index) => (
              <div key={index} className="space-y-0.5 min-w-0">
                {column.map((pericia) => (
                  <PericiaRow
                    key={pericia.id}
                    pericia={pericia}
                    pendingRoll={pendingRoll}
                    setPendingRoll={setPendingRoll}
                    isAffected={false}
                    compacta={!!furtividade}
                    onSetTraining={onSetTraining}
                    onSetField={onSetField}
                    onRollPericia={onRollPericia}
                  />
                ))}
                {/* A 2ª coluna tem uma perícia a menos: o espaço que sobra leva às relações */}
                {index === columns.length - 1 && (
                  <div className="px-1 py-0.5">
                    {/* Entrada das relações: a faixa das mãos se apontando (a mesma arte do menu do laço) */}
                    <button
                      type="button"
                      onClick={abrirRelacoes}
                      className="rel-entrada group"
                      title={dadosGuardados.length ? `Relações · ${dadosGuardados.join(' ')} no próximo teste` : 'Relações'}
                    >
                      <span className="rel-entrada-arte" aria-hidden>
                        <span className="rel-arte rel-arte-maos" style={mascara(ARTE_RELACOES.horizontal.maos)} />
                        <span className="rel-arte-brilho">
                          <span className="rel-arte rel-arte-fio" style={mascara(ARTE_RELACOES.horizontal.fio)} />
                        </span>
                      </span>
                      <span className="rel-entrada-texto font-display text-base uppercase tracking-wide leading-none">Relações</span>
                      {dadosGuardados.length > 0 && (
                        <span className="rel-entrada-texto ml-auto px-1 bg-primary text-black font-mono text-[10px] font-bold">
                          {dadosGuardados.join(' ')}
                        </span>
                      )}
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Relações: ocupam o mesmo espaço das perícias (com o limite de 12 laços cabem sem rolar; a rolagem só cobre telas estranhas) */}
        <AnimatePresence>
          {verRelacoes && (
            <motion.div
              key="relacoes"
              className="absolute inset-0 overflow-hidden"
              initial={{ opacity: 0, x: 16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 16 }}
              transition={{ duration: 0.22, ease: [0.2, 0.8, 0.2, 1] }}
            >
              <RelationsSection relacoes={relacoes} onChange={onRelacoesChange} onVoltar={() => setVista('pericias')} />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
