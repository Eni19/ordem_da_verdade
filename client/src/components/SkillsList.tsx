import { useEffect, useRef, useState } from 'react';
import { Reorder, motion, useDragControls } from 'framer-motion';
import { ChevronLeft, ChevronRight, Trash2, Zap } from 'lucide-react';
import { findProfileAbility, type AbilityRank } from '@/data/profiles';
import { cardFromSkill, type VocacaoNaFicha } from '@/utils/skillCards';
import { vocacaoDaCarta } from '@/utils/vocacoes';
import { poderDaCarta } from '@/utils/nex';
import TextoPoder from '@/components/TextoPoder';
import VocacaoPatamares from '@/components/VocacaoPatamares';
import { cardArtDataUrl } from '@/components/skillCardCanvas';
import FrenteCarta from '@/components/FrenteCarta';
import { pausarDados } from '@/components/HoloDie';
import CartaSangue, { type SangueNaFicha } from '@/components/CartaSangue';
import CartaConhecimento, { type ConhecimentoNaFicha } from '@/components/CartaConhecimento';
import CartaEnergia, { type EnergiaNaFicha } from '@/components/CartaEnergia';
import CartaMorte, { type MorteNaFicha } from '@/components/CartaMorte';
import TextoHabilidade, { NiveisHabilidade } from '@/components/TextoHabilidade';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';

interface Skill {
  id: string;
  name: string;
  origin: string;
  cost: string;
  effect: string;
  catalogId?: string; // habilidade de perfil (data/profiles.ts), vocação ("vocacao.<id>") ou poder do NEX ("nex.<marco>.<id>")
  rank?: AbilityRank;
}

interface SkillsListProps {
  /** Estado dos poderes jogados na frente da carta. */
  sangue: SangueNaFicha;
  morte: MorteNaFicha;
  conhecimento: ConhecimentoNaFicha;
  energia: EnergiaNaFicha;
  vocacaoNaFicha: VocacaoNaFicha;
  onSetSkillRank: (id: string, rank: AbilityRank) => void;
  skills: Skill[];
  onUpdateSkill: (id: string, field: keyof Skill, value: string | number | boolean) => void;
  onDeleteSkill: (id: string) => void;
  onReorderSkills: (draggedId: string, targetId: string) => void;
}

function DraggableSkillCard({
  skill,
  exitingSkillId,
  onUpdateSkill,
  setPendingDeleteSkill,
  onSetSkillRank,
  onDragDone,
  vocacaoNaFicha,
  sangue,
  morte,
  conhecimento,
  energia,
}: {
  sangue: SangueNaFicha;
  morte: MorteNaFicha;
  conhecimento: ConhecimentoNaFicha;
  energia: EnergiaNaFicha;
  vocacaoNaFicha: VocacaoNaFicha;
  onSetSkillRank: (id: string, rank: AbilityRank) => void;
  skill: Skill;
  exitingSkillId: string | null;
  onUpdateSkill: (id: string, field: keyof Skill, value: string | number | boolean) => void;
  setPendingDeleteSkill: (skill: Skill) => void;
  onDragDone: (id: string) => void;
}) {
  // Habilidade do catálogo de perfis: nome/origem/custo/efeito vêm do catálogo
  const catalog = findProfileAbility(skill.catalogId);
  // Carta da vocação: tudo sai do catálogo e do patamar; ela troca ou sai pelo topo da ficha
  const vocacao = vocacaoDaCarta(skill.catalogId);
  // Poder do NEX: excluir a carta esquece o poder; trocar é no círculo de rituais
  const doNex = poderDaCarta(skill.catalogId);
  const rank = skill.rank ?? 'base';
  // frente = arte; verso = nível, efeito e campos editáveis.
  // Habilidade livre ainda vazia começa virada, para preencher.
  const [flipped, setFlipped] = useState(() => !catalog && !vocacao && !doNex && !skill.effect);
  // durante o giro a rolagem do verso fica desligada: uma área rolável é desenhada à parte
  // pelo navegador e surgia de repente no primeiro giro
  const [turning, setTurning] = useState(false);
  const turnTimer = useRef<number | undefined>(undefined);
  const tiltRef = useRef<HTMLDivElement>(null);
  const liftRef = useRef<HTMLDivElement>(null);
  const isDragging = useRef(false);
  const draggedAt = useRef(0);
  const dragControls = useDragControls();

  // Clique vira a carta (um clique logo depois de arrastar não conta)
  const flipUntil = useRef(0);
  const flip = (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest('input, textarea, button, select')) return;
    if (isDragging.current || performance.now() - draggedAt.current < 250) return;
    resetTilt();
    // durante o giro, o mouse não mexe na carta (o giro fica inteiro e suave)
    flipUntil.current = performance.now() + 650;
    pausarDados(650);
    setFlipped((f) => !f);
    setTurning(true);
    window.clearTimeout(turnTimer.current);
    // reserva, caso o fim da transição não chegue (ex.: animações reduzidas)
    turnTimer.current = window.setTimeout(() => setTurning(false), 1200);
    // a carta sobe um pouco no meio do giro, como uma carta de verdade
    liftRef.current?.animate(
      [
        { scale: '1', translate: '0 0' },
        { scale: '1.07', translate: '0 -8px', offset: 0.5 },
        { scale: '1', translate: '0 0' },
      ],
      { duration: 600, easing: 'cubic-bezier(0.3, 0.7, 0.3, 1)' },
    );
  };

  // Arraste começa só ao mover alguns pixels (o resto é clique)
  const pointerStart = useRef<{ x: number; y: number; event: React.PointerEvent } | null>(null);
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const target = e.target as HTMLElement;
    if (target.closest('input, textarea, button, [data-no-drag]')) return;
    pointerStart.current = { x: e.clientX, y: e.clientY, event: e };
  };
  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const start = pointerStart.current;
    if (!start || isDragging.current || !(e.buttons & 1)) return;
    if (Math.hypot(e.clientX - start.x, e.clientY - start.y) < 8) return;
    pointerStart.current = null;
    dragControls.start(e);
  };
  const clearPointer = () => {
    pointerStart.current = null;
  };

  const isExiting = exitingSkillId === skill.id;
  const card = cardFromSkill(skill, vocacaoNaFicha);
  const art = cardArtDataUrl(card);
  const accent = card.color;
  // figurinhas levemente tortas, sempre do mesmo jeito para a mesma carta
  const lean = ((card.seed % 7) - 3) * 0.45;

  // Inclinação 3D e reflexo seguindo o mouse (desligado enquanto arrasta)
  const handleTilt = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = tiltRef.current;
    // o verso fica parado para ler
    if (!el || flipped || isDragging.current || performance.now() < flipUntil.current) return;
    const rect = el.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    el.style.setProperty('--ry', `${(px - 0.5) * 14}deg`);
    el.style.setProperty('--rx', `${(0.5 - py) * 12}deg`);
    el.style.setProperty('--gx', `${px * 100}%`);
    el.style.setProperty('--gy', `${py * 100}%`);
    el.classList.add('is-tilting');
  };
  function resetTilt() {
    const el = tiltRef.current;
    if (!el) return;
    el.style.setProperty('--ry', '0deg');
    el.style.setProperty('--rx', '0deg');
    el.classList.remove('is-tilting');
  }

  const fieldClass = 'w-full bg-transparent font-mono text-[13px] focus:outline-none border-b border-[#e0245e]/30 focus:border-[#e0245e] placeholder:text-white/30';

  return (
    <Reorder.Item
      as="div"
      value={skill.id}
      dragListener={false}
      dragControls={dragControls}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={clearPointer}
      onPointerCancel={clearPointer}
      onDragStart={() => {
        isDragging.current = true;
        resetTilt();
      }}
      onDragEnd={() => {
        isDragging.current = false;
        draggedAt.current = performance.now();
        onDragDone(skill.id);
      }}
      whileDrag={{ scale: 1.05, zIndex: 50 }}
      transition={{ type: 'spring', stiffness: 500, damping: 40 }}
      data-skill-id={skill.id}
      className={`skill-card-shell flex-shrink-0 w-[12.5rem] h-[17.5rem] cursor-grab active:cursor-grabbing relative select-none transition-opacity duration-200 ${
        isExiting ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
      style={{ touchAction: 'none' }}
    >
      {/* torto quando é figurinha, reto quando está virada para ler; perspectiva aqui (pai direto da carta) */}
      <div className="skill-card-lean w-full h-full" style={{ transform: `rotate(${flipped ? 0 : lean}deg)` }}>
        <div ref={liftRef} className="w-full h-full" style={{ perspective: '900px' }}>
        <div
          ref={tiltRef}
          onMouseMove={handleTilt}
          onMouseLeave={resetTilt}
          onClick={flip}
          onTransitionEnd={(e) => {
            if (e.target === e.currentTarget && e.propertyName === 'transform') setTurning(false);
          }}
          className={`skill-card ${flipped ? 'is-flipped' : ''}`}
          style={{ '--card-accent': accent } as React.CSSProperties}
        >
          {/* Frente: a arte é a carta */}
          {doNex?.poder.grupo === 'sangue' ? (
            <CartaSangue poder={doNex.poder.id} sangue={sangue} card={card} arte={art} oculta={flipped} />
          ) : doNex?.poder.grupo === 'morte' ? (
            <CartaMorte poder={doNex.poder.id} morte={morte} card={card} arte={art} oculta={flipped} />
          ) : doNex?.poder.grupo === 'conhecimento' ? (
            <CartaConhecimento poder={doNex.poder.id} conhecimento={conhecimento} card={card} arte={art} oculta={flipped} />
          ) : doNex?.poder.grupo === 'energia' ? (
            <CartaEnergia poder={doNex.poder.id} energia={energia} card={card} arte={art} oculta={flipped} />
          ) : (
            <FrenteCarta card={{ ...card, name: skill.name || 'Habilidade' }} arte={art} oculta={flipped} />
          )}

          {/* Verso: detalhes e edição */}
          <div className="skill-card-face is-back flex flex-col gap-1.5 p-2.5" aria-hidden={!flipped}>
            <div className="flex items-start gap-1">
              {catalog || vocacao || doNex ? (
                <h3 className="flex-1 font-display text-xl leading-none uppercase truncate" title={skill.name}>
                  {skill.name}
                </h3>
              ) : (
                <input
                  type="text"
                  value={skill.name}
                  onChange={(e) => onUpdateSkill(skill.id, 'name', e.target.value)}
                  className="flex-1 min-w-0 bg-transparent font-display text-xl leading-none uppercase focus:outline-none border-b border-[#e0245e]/30 focus:border-[#e0245e] placeholder:text-white/30"
                  placeholder="Nome"
                  aria-label="Nome da habilidade"
                />
              )}
              {!vocacao && (
                <button
                  onClick={() => setPendingDeleteSkill(skill)}
                  className="w-6 h-6 shrink-0 rounded-full border border-white/20 text-white/60 hover:text-white hover:bg-primary hover:border-primary flex items-center justify-center transition-colors"
                  aria-label={`Excluir ${skill.name || 'habilidade'}`}
                >
                  <Trash2 size={12} />
                </button>
              )}
            </div>

            {doNex ? (
              <>
                <span className="text-[10px] font-mono font-bold uppercase" style={{ color: accent }}>{card.tag}</span>
                <div data-no-drag className={`flex-1 min-h-0 space-y-2 ${flipped && !turning ? 'overflow-y-auto' : 'overflow-hidden'} pr-1 text-[12px] font-mono leading-snug [scrollbar-width:thin] [scrollbar-color:#e0245e_transparent]`} style={{ touchAction: 'pan-y' }}>
                  <TextoPoder poder={doNex.poder} cor={accent} />
                </div>
              </>
            ) : vocacao ? (
              <>
                <span className="text-[10px] font-mono font-bold uppercase" style={{ color: accent }}>{card.tag}</span>
                <div data-no-drag className={`flex-1 min-h-0 ${flipped && !turning ? 'overflow-y-auto' : 'overflow-hidden'} pr-1 text-[12px] font-mono leading-snug [scrollbar-width:thin] [scrollbar-color:#e0245e_transparent]`} style={{ touchAction: 'pan-y' }}>
                  <div className="mb-2 -mx-0.5">
                    <VocacaoPatamares vocacao={vocacao} patamar={vocacaoNaFicha.patamar.id} cor={accent} />
                  </div>
                  {vocacao.regra}
                </div>
              </>
            ) : catalog ? (
              <>
                <NiveisHabilidade ability={catalog} rank={rank} cor={accent} onEscolher={(r) => onSetSkillRank(skill.id, r)} />
                <div data-no-drag className={`flex-1 min-h-0 ${flipped && !turning ? 'overflow-y-auto' : 'overflow-hidden'} pr-1 text-[12.5px] font-mono leading-snug [scrollbar-width:thin] [scrollbar-color:#e0245e_transparent]`} style={{ touchAction: 'pan-y' }}>
                  <TextoHabilidade ability={catalog} rank={rank} cor={accent} />
                  {catalog.automation && (
                    <p className="mt-2 text-[11px] text-white/55 flex gap-1">
                      <Zap size={12} className="shrink-0 mt-px" style={{ color: accent }} /> {catalog.automation}
                    </p>
                  )}
                </div>
              </>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-2">
                  <input type="text" value={skill.cost || ''} onChange={(e) => onUpdateSkill(skill.id, 'cost', e.target.value)} className={fieldClass} placeholder="Custo" aria-label="Custo" />
                  <input type="text" value={skill.origin} onChange={(e) => onUpdateSkill(skill.id, 'origin', e.target.value)} className={fieldClass} placeholder="Origem" aria-label="Origem" />
                </div>
                <textarea
                  value={skill.effect}
                  onChange={(e) => onUpdateSkill(skill.id, 'effect', e.target.value)}
                  className="flex-1 min-h-0 w-full bg-transparent text-[12px] font-mono leading-snug focus:outline-none resize-none placeholder:text-white/30"
                  style={{ overflowY: flipped && !turning ? 'auto' : 'hidden' }}
                  placeholder="Efeito da habilidade"
                  aria-label="Efeito da habilidade"
                />
              </>
            )}
            <div className="text-center font-mono text-[9px] uppercase opacity-45">toque para virar</div>
          </div>
        </div>
        </div>
      </div>
    </Reorder.Item>
  );
}

export default function SkillsList({ skills, onUpdateSkill, onDeleteSkill, onReorderSkills, onSetSkillRank, vocacaoNaFicha, sangue, morte, conhecimento, energia }: SkillsListProps) {
  const carouselRef = useRef<HTMLDivElement>(null);
  // ordem local durante o arraste (as cartas abrem espaço ao vivo); ao soltar, vai para a ficha
  const [order, setOrder] = useState<string[]>(() => skills.map((s) => s.id));
  const skillIds = skills.map((s) => s.id).join('|');
  useEffect(() => {
    setOrder(skills.map((s) => s.id));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [skillIds]);
  const orderRef = useRef(order);
  orderRef.current = order;
  const byId = new Map(skills.map((s) => [s.id, s]));
  const handleDragDone = (id: string) => {
    const finalIndex = orderRef.current.indexOf(id);
    const target = skills[finalIndex];
    if (target && target.id !== id) onReorderSkills(id, target.id);
  };
  const [pendingDeleteSkill, setPendingDeleteSkill] = useState<Skill | null>(null);
  const poderPendente = poderDaCarta(pendingDeleteSkill?.catalogId);
  const [exitingSkillId, setExitingSkillId] = useState<string | null>(null);

  const scrollCards = (direction: 'left' | 'right') => {
    if (!carouselRef.current) return;
    const amount = direction === 'left' ? -340 : 340;
    carouselRef.current.scrollBy({ left: amount, behavior: 'smooth' });
  };

  return (
    <div className="flex-1 border-2 border-primary bg-black min-h-[23rem] flex flex-col relative">
      {skills.length > 0 && (
        <div className="absolute top-3 right-3 flex gap-2 z-20">
          <button
            onClick={() => scrollCards('left')}
            className="w-8 h-8 border border-primary text-primary bg-black hover:bg-primary hover:text-black transition-colors flex items-center justify-center"
            aria-label="Mover carrossel para a esquerda"
          >
            <ChevronLeft size={14} />
          </button>
          <button
            onClick={() => scrollCards('right')}
            className="w-8 h-8 border border-primary text-primary bg-black hover:bg-primary hover:text-black transition-colors flex items-center justify-center"
            aria-label="Mover carrossel para a direita"
          >
            <ChevronRight size={14} />
          </button>
        </div>
      )}

      <motion.div
        ref={carouselRef}
        layoutScroll
        className="flex-1 overflow-x-auto overflow-y-hidden p-3 pt-12 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
      >
        {skills.length === 0 ? (
          <div className="flex items-center justify-center text-muted-foreground text-center py-10 w-full min-w-[20rem]">
            <p className="font-mono text-sm">Nenhuma habilidade adicionada ainda.</p>
          </div>
        ) : (
          <Reorder.Group as="div" axis="x" values={order} onReorder={setOrder} className="flex gap-4 pr-6 min-w-max items-stretch py-2 pl-1">
            {order.map((id) => {
              const skill = byId.get(id);
              if (!skill) return null;
              return (
                <DraggableSkillCard
                  key={id}
                  skill={skill}
                  exitingSkillId={exitingSkillId}
                  onUpdateSkill={onUpdateSkill}
                  setPendingDeleteSkill={setPendingDeleteSkill}
                  onSetSkillRank={onSetSkillRank}
                  onDragDone={handleDragDone}
                  vocacaoNaFicha={vocacaoNaFicha}
                  sangue={sangue}
                  morte={morte}
                  conhecimento={conhecimento}
                  energia={energia}
                />
              );
            })}
          </Reorder.Group>
        )}
      </motion.div>

      <AlertDialog
        open={Boolean(pendingDeleteSkill)}
        onOpenChange={(open) => {
          if (!open) setPendingDeleteSkill(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir habilidade?</AlertDialogTitle>
            <AlertDialogDescription>
              {poderPendente
                ? `O personagem esquece ${poderPendente.poder.nome}. O NEX, os PV e os PD não mudam, e o marco de ${poderPendente.marco}% fica livre para outro poder no círculo de rituais.`
                : `Esta ação remove permanentemente a habilidade ${pendingDeleteSkill?.name || 'selecionada'}.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (!pendingDeleteSkill) return;
                const deletingId = pendingDeleteSkill.id;
                setExitingSkillId(deletingId);
                setPendingDeleteSkill(null);
                window.setTimeout(() => {
                  onDeleteSkill(deletingId);
                  setExitingSkillId(null);
                }, 220);
              }}
            >
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
