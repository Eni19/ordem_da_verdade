// Quadro do equipamento: a silhueta em three.js ocupa o quadro inteiro e os slots ficam nas
// laterais, como caixas da ficha (fundo escuro, borda vermelha). Cada slot liga ao seu ponto do
// corpo por uma linha fina; a do slot ativo acende e os vasos em volta do ponto brilham.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { LucideIcon } from 'lucide-react';
import { BODY_ANCHORS, FIGURE_H, FIGURE_SRC, FIGURE_W } from './silhouetteFigure';
import { slotArtScale } from '@/utils/items';
import { equippedArtAngle } from '@/utils/artTilt';
import { createSilhouetteScene, figureRect, type SilhouetteScene } from './silhouetteScene';
import { SLOT_DEFS, type SlotDef, type SlotId } from './slots';
import ScribbleArtFilter, { SCRIBBLE_EQUIPPED } from './ScribbleArtFilter';
import { useArtHulls } from './artShape';
import { placedPolygon, pointInPolygon } from '@/utils/freeInventory';

export interface SlotView {
  def: SlotDef;
  filled: boolean;
  title?: string;
  icon: LucideIcon;
  /** Arte do item (url), se houver. */
  art?: string;
  /** Ocupado por outro slot (arma de duas mãos). */
  linked?: boolean;
  /** Dá para tirar o item do slot arrastando para o inventário (mãos e slots de uso). */
  removable?: boolean;
}

interface Props {
  slots: SlotView[];
  selected: SlotId;
  onSelect: (id: SlotId) => void;
  /** Muda a cada abertura do painel: refaz a formação. */
  openKey: number;
  /** Item arrastado do slot e solto no inventário ([data-unequip-drop]): sai do slot. */
  onUnequip?: (id: SlotId) => void;
}

/**
 * Altura (fração do quadro) de cada slot: cada lado reparte a altura igualmente entre os slots
 * que tem ((i + 0.5) / n), em ordem de `row`. Com 4 slots dá 0,125…0,875; com 3 (lado direito,
 * desde que o slot de proteção saiu) dá 1/6, 1/2 e 5/6.
 */
const slotRowFraction = (def: SlotDef) => {
  const side = SLOT_DEFS.filter((d) => d.side === def.side).sort((a, b) => a.row - b.row);
  const i = side.findIndex((d) => d.id === def.id);
  return (i + 0.5) / side.length;
};
/** Tamanho da arte equipada em relação à caixa do slot. */
const ART_SCALE = 2.05;
/** Largura do quadro (px) abaixo da qual as artes grandes crescem menos (celular). */
const SMALL_STAGE = 380;

export default function EquipmentStage({ slots, selected, onSelect, openKey, onUnequip }: Props) {
  const boxRef = useRef<HTMLDivElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<SilhouetteScene | null>(null);
  const [noGl, setNoGl] = useState(false);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [hovered, setHovered] = useState<SlotId | null>(null);
  // arrastar para desequipar: o recorte sai do slot e é solto no inventário
  const [unequipDrag, setUnequipDrag] = useState<{ slot: SlotId; art?: string; x: number; y: number; over: boolean } | null>(null);
  const suppressClickRef = useRef(false);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const accent = getComputedStyle(host).getPropertyValue('--primary').trim() || '#ff1744';
    const scene = createSilhouetteScene(host, { accent });
    if (!scene) {
      setNoGl(true);
      return;
    }
    sceneRef.current = scene;
    return () => {
      scene.destroy();
      sceneRef.current = null;
    };
  }, []);

  useEffect(() => {
    sceneRef.current?.reform();
  }, [openKey]);

  const focusId = hovered ?? selected;
  useEffect(() => {
    const def = SLOT_DEFS.find((d) => d.id === focusId);
    sceneRef.current?.setFocus(def ? BODY_ANCHORS[def.anchor] : null);
  }, [focusId]);

  useLayoutEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const update = () => setSize({ w: el.clientWidth, h: el.clientHeight });
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const { w, h } = size;

  // ---------- hitbox: o mouse acerta o recorte (contorno da arte), não o quadrado da imagem ----------
  const hulls = useArtHulls(slots.map((v) => (v.filled ? v.art : undefined)));
  // giro leve alternado; arte comprida e deitada (machado, rifle) sobe para não disputar espaço com o corpo
  const artScale = (art?: string) => slotArtScale(art, w < SMALL_STAGE);
  const baseAngle = (def: SlotDef) => (def.row % 2 ? 1 : -1) * (def.side === 'left' ? 5 : -4);
  const artAngle = ({ def, art }: SlotView) => equippedArtAngle(art ? hulls[art] : undefined, baseAngle(def), artScale(art));
  const slotAt = (x: number, y: number): SlotId | null => {
    const root = boxRef.current;
    if (!root) return null;
    // primeiro as artes (o slot escolhido fica por cima), depois as caixas vazias
    const order = [...slots].sort((a, b) => Number(b.def.id === selected) - Number(a.def.id === selected));
    for (const view of order) {
      if (!view.filled || !view.art) continue;
      const img = root.querySelector<HTMLImageElement>(`[data-art-slot="${view.def.id}"]`);
      const hull = hulls[view.art];
      if (!img) continue;
      const r = img.getBoundingClientRect();
      const size = img.offsetWidth; // tamanho sem a escala do hover
      const center = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      if (!hull) {
        if (Math.hypot(x - center.x, y - center.y) < size * 0.35) return view.def.id;
        continue;
      }
      const poly = placedPolygon({ hull, w: size, h: size }, { ...center, angle: artAngle(view) });
      if (pointInPolygon({ x, y }, poly)) return view.def.id;
    }
    for (const view of slots) {
      if (view.filled && view.art) continue;
      const box = root.querySelector<HTMLElement>(`[data-slot-box="${view.def.id}"]`);
      const r = box?.getBoundingClientRect();
      if (r && x >= r.left - 4 && x <= r.right + 4 && y >= r.top - 20 && y <= r.bottom + 4) return view.def.id;
    }
    return null;
  };
  const dropZoneAt = (x: number, y: number) =>
    document.elementsFromPoint(x, y).find((el) => el instanceof HTMLElement && el.dataset.unequipDrop !== undefined) as HTMLElement | undefined;

  /** Começa a arrastar o item do slot. Mouse: ao mover uns pixels. Toque: segurando um instante
   *  (assim rolar a ficha por cima do corpo continua funcionando). */
  const startUnequipDrag = (e: React.PointerEvent) => {
    if (!onUnequip || (e.pointerType === 'mouse' && e.button !== 0)) return;
    const slot = slotAt(e.clientX, e.clientY);
    const view = slots.find((v) => v.def.id === slot);
    if (!slot || !view?.filled || !view.removable || view.linked) return;
    const touch = e.pointerType !== 'mouse';
    const start = { x: e.clientX, y: e.clientY };
    let last = start;
    let active = false;
    let zone: HTMLElement | undefined;
    const begin = () => {
      active = true;
      suppressClickRef.current = true;
      navigator.vibrate?.(15);
      setUnequipDrag({ slot, art: view.art, x: last.x, y: last.y, over: false });
    };
    const holdTimer = touch ? window.setTimeout(begin, 320) : 0;
    const setZone = (next: HTMLElement | undefined) => {
      if (next === zone) return;
      zone?.removeAttribute('data-unequip-hover');
      next?.setAttribute('data-unequip-hover', '');
      zone = next;
    };
    const move = (ev: PointerEvent) => {
      last = { x: ev.clientX, y: ev.clientY };
      if (!active) {
        const far = Math.hypot(last.x - start.x, last.y - start.y) > 6;
        if (far && touch) return finish(); // rolou a tela antes de segurar: não é arrasto
        if (far) begin();
        else return;
      }
      setZone(dropZoneAt(last.x, last.y));
      setUnequipDrag((d) => d && { ...d, x: last.x, y: last.y, over: !!zone });
    };
    const blockScroll = (ev: TouchEvent) => {
      if (active && ev.cancelable) ev.preventDefault();
    };
    const finish = (ev?: PointerEvent) => {
      window.clearTimeout(holdTimer);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', cancel);
      window.removeEventListener('touchmove', blockScroll);
      const drop = active && ev && dropZoneAt(ev.clientX, ev.clientY);
      setZone(undefined);
      setUnequipDrag(null);
      if (drop) onUnequip(slot);
      if (active) window.setTimeout(() => (suppressClickRef.current = false), 0);
    };
    const up = (ev: PointerEvent) => finish(ev);
    const cancel = () => finish();
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', cancel);
    window.addEventListener('touchmove', blockScroll, { passive: false });
  };

  const slotSize = Math.round(Math.max(44, Math.min(62, w * 0.13)));
  const margin = 10;
  const fig = figureRect(w, h);
  const pos = (def: SlotDef) => {
    const cy = h * slotRowFraction(def);
    const x = def.side === 'left' ? margin : w - margin - slotSize;
    return { x, y: cy - slotSize / 2, cy };
  };
  const artSize = (view: SlotView) => slotSize * ART_SCALE * artScale(view.art);
  /** Quanto a arte sai do centro da caixa em direção ao corpo (px). A inclinada ou ampliada encosta na borda do quadro. */
  const artPull = (view: SlotView) => {
    const pull = slotSize * 0.55;
    const hull = view.art ? hulls[view.art] : undefined;
    const angle = artAngle(view);
    if (!hull || (angle === baseAngle(view.def) && artScale(view.art) === 1)) return Math.round(pull);
    const size = artSize(view);
    const xs = placedPolygon({ hull, w: size, h: size }, { x: 0, y: 0, angle }).map((v) => v.x);
    const outer = view.def.side === 'left' ? -Math.min(...xs) : Math.max(...xs);
    // 1.08 = escala do slot escolhido; 8 px de folga para o contorno em rabisco
    return Math.round(outer * 1.08 - slotSize / 2 - margin + 8);
  };
  const anchorPx = (def: SlotDef) => {
    const a = BODY_ANCHORS[def.anchor];
    return { x: fig.left + (a.x / FIGURE_W) * fig.width, y: fig.top + (a.y / FIGURE_H) * fig.height };
  };

  return (
    <div
      ref={boxRef}
      className="relative aspect-[4/5] w-full overflow-hidden bg-[#060506]"
      style={{ cursor: hovered ? 'pointer' : undefined }}
      onPointerMove={(e) => {
        if (e.pointerType !== 'mouse') return;
        const hit = slotAt(e.clientX, e.clientY);
        setHovered((cur) => (cur === hit ? cur : hit));
      }}
      onPointerLeave={() => setHovered(null)}
      onPointerDown={startUnequipDrag}
      onContextMenu={(e) => unequipDrag && e.preventDefault()}
      onClick={(e) => {
        if (e.detail === 0) return; // teclado: o próprio botão trata
        if (suppressClickRef.current) return;
        const hit = slotAt(e.clientX, e.clientY);
        if (hit) onSelect(hit);
      }}
    >
      <div ref={hostRef} className="absolute inset-0">
        {noGl && <img src={FIGURE_SRC} alt="" className="absolute inset-0 m-auto h-[94%] object-contain" draggable={false} />}
      </div>

      {w > 0 && (
        <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox={`0 0 ${w} ${h}`} fill="none">
          {SLOT_DEFS.map((def) => {
            const p = pos(def);
            const a = anchorPx(def);
            const left = def.side === 'left';
            const sx = left ? p.x + slotSize : p.x;
            const elbow = left ? Math.min(a.x - 12, sx + 18) : Math.max(a.x + 12, sx - 18);
            const active = focusId === def.id;
            return (
              <polyline
                key={def.id}
                points={`${sx},${p.cy} ${elbow},${p.cy} ${a.x},${a.y}`}
                stroke="var(--primary)"
                strokeWidth={active ? 1.5 : 1}
                strokeOpacity={active ? 1 : 0.3}
                className={active ? 'eq-line-active' : undefined}
              />
            );
          })}
        </svg>
      )}

      {w > 0 &&
        slots.map((view) => {
          const { def } = view;
          const p = pos(def);
          const isSel = selected === def.id;
          const isHover = hovered === def.id;
          const Icon = view.icon;
          const left = def.side === 'left';
          const hasArt = view.filled && !!view.art;
          return (
            <button
              key={def.id}
              type="button"
              // o mouse é tratado pelo quadro (slotAt); o botão fica para o teclado e leitores de tela
              onClick={(e) => {
                if (e.detail === 0) onSelect(def.id);
              }}
              onFocus={() => setHovered(def.id)}
              onBlur={() => setHovered((cur) => (cur === def.id ? null : cur))}
              aria-pressed={isSel}
              data-hover={isHover ? '' : undefined}
              data-equip-slot={def.id}
              aria-label={`${def.label}${view.title ? `: ${view.title}` : ', vazio'}`}
              title={view.title ? `${def.label}: ${view.title}` : def.label}
              className={`eq-slot pointer-events-none absolute flex flex-col ${left ? 'items-start' : 'items-end'}`}
              // slots de cima na frente: a arte do slot de baixo não cobre a legenda
              style={{ left: p.x, top: p.y - 16, width: slotSize, '--eq-z': 8 - def.row } as React.CSSProperties}
            >
              {/* com arte, o nome sai de cima e vira uma legenda pequena embaixo do recorte */}
              <span
                className={`relative z-20 mb-1 block w-[160%] truncate font-display text-[13px] leading-none ${left ? 'text-left' : 'text-right'} ${
                  isSel ? 'text-primary' : isHover ? 'text-white' : 'text-white/80'
                } ${hasArt ? 'invisible' : ''}`}
              >
                {def.label}
              </span>
              <span
                className={`relative flex items-center justify-center transition-colors ${
                  hasArt
                    ? '' // com arte, a caixa some: fica só o recorte
                    : isSel
                      ? 'border-2 border-primary bg-primary text-black'
                      : isHover
                        ? 'border-2 border-primary bg-primary/15 text-primary'
                        : 'border-2 border-primary/70 bg-black/75 text-primary'
                }`}
                data-slot-box={def.id}
                style={{ width: slotSize, height: slotSize }}
              >
                {view.filled ? (
                  view.art ? (
                    // a arte do item ocupa o lugar da caixa, bem maior que ela, puxada para o lado do corpo
                    <img
                      src={view.art}
                      alt=""
                      draggable={false}
                      data-art-slot={def.id}
                      className={`eq-slot-art pointer-events-none absolute left-1/2 top-1/2 max-w-none object-contain ${SCRIBBLE_EQUIPPED && !view.linked ? 'eq-scribble' : ''} ${view.linked || unequipDrag?.slot === def.id ? 'opacity-35' : ''}`}
                      style={{
                        width: artSize(view),
                        height: artSize(view),
                        transform: `translate(calc(-50% + ${left ? 1 : -1} * ${artPull(view)}px), -50%) rotate(${artAngle(view)}deg)`,
                      }}
                    />
                  ) : (
                    <Icon className={`h-[48%] w-[48%] ${view.linked ? 'opacity-40' : ''}`} strokeWidth={1.6} />
                  )
                ) : (
                  <span className={`font-mono text-lg leading-none ${isSel ? 'text-black' : 'text-primary/60'}`}>+</span>
                )}
              </span>
              {hasArt && (
                <span
                  className={`eq-slot-caption relative z-20 block w-fit max-w-[170%] truncate bg-black/75 px-1 py-0.5 font-mono text-[9px] uppercase leading-none tracking-[0.18em] ${
                    left ? 'text-left' : 'self-end text-right'
                  } ${isSel ? 'text-primary' : isHover ? 'text-white/80' : 'text-white/45'}`}
                  style={{ marginTop: Math.round(Math.min(slotSize * 0.5 - 2, h - p.cy - slotSize / 2 - 17)), textShadow: '0 0 3px #000, 0 0 3px #000', [left ? 'marginLeft' : 'marginRight']: Math.round(slotSize * 0.2) }}
                >
                  {def.label}
                </span>
              )}
            </button>
          );
        })}

      {/* recorte que segue o ponteiro ao arrastar para desequipar */}
      {unequipDrag &&
        createPortal(
          <div
            className="eq-unequip-ghost pointer-events-none fixed z-[200]"
            data-over={unequipDrag.over ? '' : undefined}
            style={{ left: unequipDrag.x, top: unequipDrag.y }}
          >
            {unequipDrag.art && <img src={unequipDrag.art} alt="" draggable={false} style={{ width: slotSize * 1.6, height: slotSize * 1.6 }} />}
            <span>{unequipDrag.over ? 'solte para tirar' : 'arraste até o inventário'}</span>
          </div>,
          document.body,
        )}

      {SCRIBBLE_EQUIPPED && <ScribbleArtFilter />}

    </div>
  );
}
