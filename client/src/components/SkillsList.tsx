import { useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Trash2, Zap } from 'lucide-react';
import { RANK_LABELS, availableRanks, findProfileAbility, type AbilityRank } from '@/data/profiles';
import { cardFromSkill } from '@/utils/skillCards';
import { cardArtDataUrl } from '@/components/skillCardCanvas';
import anime from 'animejs';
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
  catalogId?: string; // habilidade de perfil (catálogo em data/profiles.ts)
  rank?: AbilityRank;
}

interface SkillsListProps {
  onSetSkillRank: (id: string, rank: AbilityRank) => void;
  skills: Skill[];
  onUpdateSkill: (id: string, field: keyof Skill, value: string | number | boolean) => void;
  onDeleteSkill: (id: string) => void;
  onReorderSkills: (draggedId: string, targetId: string) => void;
}

function DraggableSkillCard({
  skill,
  draggedSkillId,
  setDraggedSkillId,
  exitingSkillId,
  onUpdateSkill,
  setPendingDeleteSkill,
  onReorderSkills,
  onSetSkillRank,
}: {
  onSetSkillRank: (id: string, rank: AbilityRank) => void;
  skill: Skill;
  draggedSkillId: string | null;
  setDraggedSkillId: (id: string | null) => void;
  exitingSkillId: string | null;
  onUpdateSkill: (id: string, field: keyof Skill, value: string | number | boolean) => void;
  setPendingDeleteSkill: (skill: Skill) => void;
  onReorderSkills: (draggedId: string, targetId: string) => void;
}) {
  const elRef = useRef<HTMLDivElement>(null);
  const isDragging = useRef(false);
  // Habilidade do catálogo de perfis: nome/origem/custo/efeito vêm do catálogo
  const catalog = findProfileAbility(skill.catalogId);
  const rank = skill.rank ?? 'base';
  const startX = useRef(0);
  const startY = useRef(0);
  const currentTx = useRef(0);
  const currentTy = useRef(0);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;

    const target = e.target as HTMLElement;
    if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'BUTTON' || target.closest('button')) {
      return;
    }

    isDragging.current = true;
    startX.current = e.clientX;
    startY.current = e.clientY;
    currentTx.current = 0;
    currentTy.current = 0;

    setDraggedSkillId(skill.id);

    if (elRef.current) {
      elRef.current.setPointerCapture(e.pointerId);
      elRef.current.style.zIndex = '50';
      anime({
        targets: elRef.current,
        scale: 1.05,
        boxShadow: '0 0 20px rgba(255, 23, 68, 0.4)',
        duration: 50,
        easing: 'easeOutQuad',
      });
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging.current || !elRef.current) return;

    const dx = e.clientX - startX.current;
    const dy = e.clientY - startY.current;
    currentTx.current = dx;
    currentTy.current = dy;

    anime.set(elRef.current, { translateX: currentTx.current, translateY: currentTy.current });
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging.current || !elRef.current) return;
    isDragging.current = false;

    elRef.current.releasePointerCapture(e.pointerId);
    elRef.current.style.zIndex = '1';

    setDraggedSkillId(null);

    anime({
      targets: elRef.current,
      scale: 1,
      translateX: 0,
      translateY: 0,
      boxShadow: '0 0 0px rgba(0,0,0,0)',
      duration: 400,
      easing: 'easeOutElastic(1, .8)',
    });

    const parent = elRef.current.parentElement;
    if (parent) {
      const myRect = elRef.current.getBoundingClientRect();
      const myCenter = myRect.left + myRect.width / 2;

      const children = Array.from(parent.children) as HTMLElement[];
      let targetSkillId: string | null = null;

      for (const child of children) {
        if (child === elRef.current) continue;
        const rect = child.getBoundingClientRect();
        if (myCenter > rect.left && myCenter < rect.right) {
          targetSkillId = child.getAttribute('data-skill-id');
          break;
        }
      }

      if (targetSkillId && targetSkillId !== skill.id) {
        onReorderSkills(skill.id, targetSkillId);
      }
    }
  };

  const isExiting = exitingSkillId === skill.id;
  const isAnotherDragging = draggedSkillId && draggedSkillId !== skill.id;

  const card = cardFromSkill(skill);
  const art = cardArtDataUrl(card);
  const accent = card.color;

  // Inclinação 3D e reflexo seguindo o mouse (desligado enquanto arrasta)
  const tiltRef = useRef<HTMLDivElement>(null);
  const handleTilt = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = tiltRef.current;
    if (!el || isDragging.current) return;
    const rect = el.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    el.style.setProperty('--ry', `${(px - 0.5) * 12}deg`);
    el.style.setProperty('--rx', `${(0.5 - py) * 10}deg`);
    el.style.setProperty('--gx', `${px * 100}%`);
    el.style.setProperty('--gy', `${py * 100}%`);
    el.classList.add('is-tilting');
  };
  const resetTilt = () => {
    const el = tiltRef.current;
    if (!el) return;
    el.style.setProperty('--ry', '0deg');
    el.style.setProperty('--rx', '0deg');
    el.classList.remove('is-tilting');
  };

  const statInput = 'w-full bg-transparent text-center font-display text-base leading-none text-white focus:outline-none placeholder:text-white/30';

  return (
    <div
      ref={elRef}
      data-skill-id={skill.id}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      className={`skill-card-shell flex-shrink-0 w-[16.5rem] cursor-grab active:cursor-grabbing transition-opacity duration-300 relative select-none ${
        isExiting ? 'opacity-0 scale-95 pointer-events-none' : 'opacity-100'
      } ${isAnotherDragging ? 'opacity-40' : 'opacity-100'}`}
      style={{ touchAction: 'none' }}
    >
      <div ref={tiltRef} onMouseMove={handleTilt} onMouseLeave={resetTilt} className="skill-card" style={{ '--card-accent': accent } as React.CSSProperties}>
        {/* Arte com etiqueta, nome e estatísticas por cima (como uma figurinha) */}
        <div className="relative h-48 rounded-[11px] overflow-hidden bg-black" style={{ backgroundImage: `url(${art})`, backgroundSize: 'cover', backgroundPosition: 'center' }}>
          <div className="absolute inset-0 bg-gradient-to-b from-transparent via-black/40 to-black/95" />
          <span
            className="absolute top-2 left-2 w-8 h-8 rounded-full border-2 border-[#1d1917] bg-[#ebe2cc] flex items-center justify-center"
            aria-hidden
          >
            <span className="w-5 h-5 rounded-full flex items-center justify-center font-display text-sm text-black leading-none" style={{ backgroundColor: accent }}>
              {card.core ? '★' : card.profile ? card.profile[0].toUpperCase() : '✦'}
            </span>
          </span>
          <button
            onClick={() => setPendingDeleteSkill(skill)}
            className="absolute top-2 right-2 w-7 h-7 rounded-full bg-black/60 border border-white/20 text-white/70 hover:text-white hover:bg-primary hover:border-primary flex items-center justify-center transition-colors z-10"
            aria-label={`Excluir ${skill.name || 'habilidade'}`}
          >
            <Trash2 size={13} />
          </button>

          <div className="absolute inset-x-0 bottom-0 p-2.5 space-y-1">
            <span className="inline-block px-1.5 py-0.5 rounded-[4px] text-[9px] font-mono font-bold uppercase text-black" style={{ backgroundColor: accent }}>
              {card.tag}
            </span>
            {catalog ? (
              <h3 className="font-display text-[1.9rem] leading-[0.9] uppercase text-white drop-shadow truncate" title={skill.name}>
                {skill.name}
              </h3>
            ) : (
              <input
                type="text"
                value={skill.name}
                onChange={(e) => onUpdateSkill(skill.id, 'name', e.target.value)}
                className="w-full bg-transparent font-display text-[1.9rem] leading-[0.9] uppercase text-white focus:outline-none border-b border-transparent focus:border-white/40 placeholder:text-white/30"
                placeholder="Nome da habilidade"
                aria-label="Nome da habilidade"
              />
            )}
            {/* Custo · Nível · Perfil/Origem */}
            <div className="grid grid-cols-3 rounded-[8px] bg-white/[0.08] border border-white/15 backdrop-blur-sm divide-x divide-white/15">
              <div className="px-1 py-1 text-center">
                {catalog ? (
                  <span className="block font-display text-base leading-none text-white truncate">{card.stats[0].value}</span>
                ) : (
                  <input type="text" value={skill.cost || ''} onChange={(e) => onUpdateSkill(skill.id, 'cost', e.target.value)} className={statInput} placeholder="—" aria-label="Custo" />
                )}
                <span className="block text-[8px] font-mono font-bold uppercase text-white/50">Custo</span>
              </div>
              <div className="px-1 py-1 text-center">
                <span className="block font-display text-base leading-none text-white truncate">{card.stats[1].value}</span>
                <span className="block text-[8px] font-mono font-bold uppercase text-white/50">Nível</span>
              </div>
              <div className="px-1 py-1 text-center">
                {catalog ? (
                  <span className="block font-display text-base leading-none text-white truncate">{card.stats[2].value}</span>
                ) : (
                  <input type="text" value={skill.origin} onChange={(e) => onUpdateSkill(skill.id, 'origin', e.target.value)} className={statInput} placeholder="—" aria-label="Origem" />
                )}
                <span className="block text-[8px] font-mono font-bold uppercase text-white/50">{catalog ? 'Perfil' : 'Origem'}</span>
              </div>
            </div>
          </div>
          <div className="skill-card-glare" aria-hidden />
        </div>

        {/* Nível (catálogo) e efeito */}
        <div className="rounded-[11px] bg-[#0c0a0b] p-2 space-y-1.5">
          {catalog && (
            <div className="skill-rank flex gap-1" role="radiogroup" aria-label="Nível da habilidade">
              {availableRanks(catalog).map((option) => (
                <button
                  key={option}
                  type="button"
                  role="radio"
                  aria-checked={rank === option}
                  onClick={() => onSetSkillRank(skill.id, option)}
                  className="flex-1 h-6 rounded-[5px] text-[10px] font-bold uppercase border transition-colors"
                  style={
                    rank === option
                      ? { backgroundColor: accent, borderColor: accent, color: '#000' }
                      : { borderColor: `${accent}55`, color: accent }
                  }
                >
                  {RANK_LABELS[option]}
                </button>
              ))}
            </div>
          )}
          {catalog?.automation && (
            <p className="text-[10px] font-mono leading-snug flex gap-1" style={{ color: accent }}>
              <Zap size={11} className="shrink-0 mt-px" /> {catalog.automation}
            </p>
          )}
          {catalog ? (
            <div className="h-24 overflow-y-auto pr-1 text-[11px] font-mono leading-snug text-white/70 whitespace-pre-line">{skill.effect}</div>
          ) : (
            <textarea
              value={skill.effect}
              onChange={(e) => onUpdateSkill(skill.id, 'effect', e.target.value)}
              className="w-full h-36 bg-transparent text-[11px] font-mono leading-snug text-white/75 focus:outline-none resize-none placeholder:text-white/30"
              placeholder="Efeito da habilidade"
              aria-label="Efeito da habilidade"
            />
          )}
        </div>

        <div className="text-center font-display text-sm leading-none text-[#1d1917] tracking-wide pb-0.5">✦ Ordem da Verdade</div>
      </div>
    </div>
  );
}

export default function SkillsList({ skills, onUpdateSkill, onDeleteSkill, onReorderSkills, onSetSkillRank }: SkillsListProps) {
  const carouselRef = useRef<HTMLDivElement>(null);
  const [draggedSkillId, setDraggedSkillId] = useState<string | null>(null);
  const [pendingDeleteSkill, setPendingDeleteSkill] = useState<Skill | null>(null);
  const [exitingSkillId, setExitingSkillId] = useState<string | null>(null);

  const scrollCards = (direction: 'left' | 'right') => {
    if (!carouselRef.current) return;
    const amount = direction === 'left' ? -340 : 340;
    carouselRef.current.scrollBy({ left: amount, behavior: 'smooth' });
  };

  return (
    <div className="flex-1 border-2 border-primary bg-black min-h-0 flex flex-col relative">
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

      <div ref={carouselRef} className="flex-1 overflow-x-auto overflow-y-hidden p-3 pt-12 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden" style={{ touchAction: 'none' }}>
        <div className="flex gap-4 pr-6 min-w-max items-stretch pb-2">
          {skills.length === 0 ? (
            <div className="flex items-center justify-center text-muted-foreground text-center py-10 w-full min-w-[20rem]">
              <p className="font-mono text-sm">Nenhuma habilidade adicionada ainda.</p>
            </div>
          ) : (
            skills.map((skill) => (
              <DraggableSkillCard
                key={skill.id}
                skill={skill}
                draggedSkillId={draggedSkillId}
                setDraggedSkillId={setDraggedSkillId}
                exitingSkillId={exitingSkillId}
                onUpdateSkill={onUpdateSkill}
                setPendingDeleteSkill={setPendingDeleteSkill}
                onReorderSkills={onReorderSkills}
                onSetSkillRank={onSetSkillRank}
              />
            ))
          )}
        </div>
      </div>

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
              Esta ação remove permanentemente a habilidade {pendingDeleteSkill?.name || 'selecionada'}.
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
