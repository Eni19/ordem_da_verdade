// Mochila livre: o inventário como um quadro onde as artes ficam soltas. O jogador arrasta e
// gira à vontade; segurando, o item passa por cima dos outros, mas só pode ser solto num lugar
// livre (colisão pelo contorno do recorte, utils/freeInventory). O tamanho
// do quadro vem da mochila (linhas) e do Físico (colunas), em unidades de célula do grid.
// Itens sem lugar (mochila cheia, mochila menor) ficam na faixa "Fora da mochila".
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { RotateCcw, RotateCw } from 'lucide-react';
import type { InventoryItem } from '../InventoryGrid';
import {
  SQUARE_HULL,
  boundsShift,
  findFreePlacement,
  isFreeSpot,
  placedEdge,
  placedPolygon,
  pointInPolygon,
  pushOut,
  shrinkHull,
  type FreeBoard,
  type FreePlacement,
  type FreeShape,
  type Vec,
} from '@/utils/freeInventory';
import { useArtHulls } from './artShape';
import { clearSlotMarks, equipSlotAt, markSlots, useEdgeAutoScroll } from './dragToSlot';

import { OUTSIDE_BAG_BLOCK as OUTSIDE_BAG_MESSAGE } from '@/utils/equipment';
import { freeArtScale } from '@/utils/items';

interface Props {
  items: InventoryItem[];
  /** Tamanho do quadro em unidades (colunas × linhas do grid). */
  width: number;
  height: number;
  equippedIds: string[];
  /** Etiqueta por item (Dado de Munição). */
  badges?: Record<string, string>;
  onPlace: (id: string, placement: FreePlacement | null) => void;
  onOpenItem: (item: InventoryItem) => void;
  onItemContextMenu: (e: React.MouseEvent, item: InventoryItem) => void;
  onSlotDrop?: (itemId: string, slot: string) => void;
  canDropOnSlot?: (item: InventoryItem, slot: string) => boolean;
  /** Item que não coube; `isNew` = nunca teve lugar (não foi a mochila que diminuiu). */
  onOverflow?: (item: InventoryItem, isNew: boolean) => void;
  /** Item arrastado para fora do quadro: vai para "Fora da mochila". */
  onMoveOut: (id: string) => void;
  /** Soltou num slot um item que não pode ir lá (ex.: fora da mochila). */
  onDropBlocked?: (message: string) => void;
}

interface Drag {
  id: string;
  mode: 'move' | 'rotate';
  /** Posição antes do arrasto (null = veio de fora da mochila). */
  start: FreePlacement | null;
  /** Posição válida atual (null = ainda fora do quadro). */
  current: FreePlacement | null;
  grab: Vec;
  angle: number;
  startClient: Vec;
  moved: boolean;
  outside: boolean;
  blocked: boolean;
}

const MAX_UNIT_PX = 64;
/** Quanto o contorno de colisão encolhe em relação ao recorte (0,9 = 10% menor). */
const COLLISION_SCALE = 0.9;
const ROTATE_STEP = 15;

// tamanho na mochila livre: o formato (w×h) vezes a escala da arte no catálogo (freeScale)
const itemSize = (item: InventoryItem) => {
  const k = freeArtScale(item.icon);
  return { w: (item.shape?.[0]?.length || 2) * k, h: (item.shape?.length || 2) * k };
};

const isPlacement = (v: unknown): v is FreePlacement =>
  !!v && typeof v === 'object' && ['x', 'y', 'angle'].every((k) => typeof (v as Record<string, unknown>)[k] === 'number');

export default function FreeBag({
  items,
  width,
  height,
  equippedIds,
  badges = {},
  onPlace,
  onOpenItem,
  onItemContextMenu,
  onSlotDrop,
  canDropOnSlot,
  onOverflow,
  onMoveOut,
  onDropBlocked,
}: Props) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const pointerRef = useRef<Vec>({ x: 0, y: 0 });
  const [unit, setUnit] = useState(48);
  const [drag, setDrag] = useState<Drag | null>(null);
  const dragRef = useRef<Drag | null>(null);
  dragRef.current = drag;
  const [selected, setSelected] = useState<string | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  const [ghost, setGhost] = useState<Vec | null>(null);

  useLayoutEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const update = () => setUnit(Math.max(24, Math.min(MAX_UNIT_PX, el.clientWidth / width)));
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [width]);

  const hulls = useArtHulls(items.map((i) => i.icon));
  // colisão com o contorno um pouco menor (só encostar na borda de papel não impede);
  // o hover e o clique usam o contorno inteiro (hitShapeOf)
  const hitShapeOf = (item: InventoryItem): FreeShape | null => {
    const { w, h } = itemSize(item);
    if (!item.icon) return { hull: SQUARE_HULL, w, h };
    const hull = hulls[item.icon];
    return hull ? { hull, w, h } : null;
  };
  const shapeOf = (item: InventoryItem): FreeShape | null => {
    const shape = hitShapeOf(item);
    // a borda do quadro usa o contorno inteiro: a arte nunca passa da borda (e não aparece cortada)
    return shape && { ...shape, hull: shrinkHull(shape.hull, COLLISION_SCALE), edgeHull: shape.hull };
  };
  const ready = items.every((i) => shapeOf(i));

  // posições salvas que ainda cabem no quadro (mochila menor deixa itens de fora)
  const placements = useMemo(() => {
    const map = new Map<string, FreePlacement>();
    for (const item of items) {
      const p = (item as { freePosition?: unknown }).freePosition;
      const shape = shapeOf(item);
      if (item.outsideBag || !isPlacement(p) || !shape) continue;
      const poly = placedPolygon(shape, p);
      const inside = poly.every((v) => v.x > -0.02 && v.y > -0.02 && v.x < width + 0.02 && v.y < height + 0.02);
      if (!inside) continue;
      // posição salva com a arte passando um pouco da borda (antes a borda usava o contorno
      // menor, ou a arte cresceu): empurra para dentro em vez de cortar a arte
      const shift = boundsShift(placedEdge(shape, p), width, height);
      map.set(item.id, shift ? { ...p, x: p.x + shift.x, y: p.y + shift.y } : p);
    }
    return map;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, hulls, width, height]);

  const boardFor = (exceptId: string, extra?: Map<string, FreePlacement>): FreeBoard => {
    const others: Vec[][] = [];
    for (const item of items) {
      if (item.id === exceptId) continue;
      const p = extra?.get(item.id) ?? placements.get(item.id);
      const shape = shapeOf(item);
      if (p && shape) others.push(placedPolygon(shape, p));
    }
    return { width, height, others };
  };

  // itens sem posição (novos ou vindos do grid): procura um lugar livre, um de cada vez
  const triedRef = useRef(new Set<string>());
  useEffect(() => {
    if (!ready || drag) return;
    const local = new Map(placements);
    for (const item of items) {
      if (local.has(item.id) || item.outsideBag) continue;
      if (triedRef.current.has(item.id)) continue;
      triedRef.current.add(item.id);
      const shape = shapeOf(item)!;
      const spot = findFreePlacement(shape, boardFor(item.id, local));
      if (spot) {
        local.set(item.id, spot);
        onPlace(item.id, spot);
      } else {
        onOverflow?.(item, !(item as { freePosition?: unknown }).freePosition);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, items, placements, drag]);

  const outsideItems = items.filter((i) => !placements.has(i.id));

  // item que acabou de entrar (catálogo, item em branco): chega com destaque
  const seenRef = useRef<Set<string> | null>(null);
  const [arriving, setArriving] = useState<Set<string>>(new Set());
  useEffect(() => {
    const ids = new Set(items.map((i) => i.id));
    if (!seenRef.current) {
      seenRef.current = ids;
      return;
    }
    const fresh = items.filter((i) => !seenRef.current!.has(i.id)).map((i) => i.id);
    seenRef.current = ids;
    if (!fresh.length) return;
    setArriving((a) => new Set([...Array.from(a), ...fresh]));
    const t = window.setTimeout(() => {
      setArriving((a) => new Set(Array.from(a).filter((id) => !fresh.includes(id))));
    }, 2200);
    return () => window.clearTimeout(t);
  }, [items]);

  // ---------- coordenadas ----------
  const toUnits = (clientX: number, clientY: number): Vec => {
    const r = boardRef.current!.getBoundingClientRect();
    return { x: (clientX - r.left) / unit, y: (clientY - r.top) / unit };
  };
  const insideBoard = (clientX: number, clientY: number) => {
    const r = boardRef.current?.getBoundingClientRect();
    return !!r && clientX >= r.left && clientX <= r.right && clientY >= r.top && clientY <= r.bottom;
  };
  const placementOf = (id: string) => (drag?.id === id ? drag.current : placements.get(id)) ?? null;

  /** Item do quadro sob o ponto (o de cima primeiro), pelo contorno do recorte. */
  const itemAt = (pt: Vec): InventoryItem | null => {
    for (let i = items.length - 1; i >= 0; i--) {
      const item = items[i];
      const p = placementOf(item.id);
      const shape = hitShapeOf(item);
      if (p && shape && pointInPolygon(pt, placedPolygon(shape, p))) return item;
    }
    return null;
  };

  // ---------- arrastar e girar ----------
  const beginDrag = (e: React.PointerEvent, item: InventoryItem, mode: Drag['mode']) => {
    const start = placements.get(item.id) ?? null;
    const pt = toUnits(e.clientX, e.clientY);
    const shape = shapeOf(item);
    if (!shape) return;
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    pointerRef.current = { x: e.clientX, y: e.clientY };
    setSelected(item.id);
    setDrag({
      id: item.id,
      mode,
      start,
      current: start,
      grab: start ? { x: pt.x - start.x, y: pt.y - start.y } : { x: 0, y: 0 },
      angle: start?.angle ?? 0,
      startClient: { x: e.clientX, y: e.clientY },
      moved: false,
      outside: !start,
      blocked: false,
    });
  };

  const stepDrag = (clientX: number, clientY: number, angleDelta = 0) => {
    const d = dragRef.current;
    if (!d) return;
    const item = items.find((i) => i.id === d.id);
    const shape = item && shapeOf(item);
    if (!item || !shape) return;
    pointerRef.current = { x: clientX, y: clientY };
    const moved = d.moved || Math.hypot(clientX - d.startClient.x, clientY - d.startClient.y) > 4;
    const pt = toUnits(clientX, clientY);
    const board = boardFor(d.id);
    let next = d.current;
    let blocked = false;
    let angle = d.angle + angleDelta;
    const inside = insideBoard(clientX, clientY);

    // Segurando o item, a colisão fica desligada: ele passa por cima dos outros (só não sai
    // do quadro). Soltar em cima de outro item não vale: ele volta para onde estava.
    if (d.mode === 'rotate' && d.current) {
      const raw = (Math.atan2(pt.y - d.current.y, pt.x - d.current.x) * 180) / Math.PI + 90;
      const snapped = Math.round(raw / ROTATE_STEP) * ROTATE_STEP;
      angle = Math.abs(raw - snapped) < 5 ? snapped : raw;
      next = clampInside(shape, { ...d.current, angle }, width, height);
    } else if (inside || d.current) {
      const target = d.current
        ? { x: pt.x - d.grab.x, y: pt.y - d.grab.y, angle }
        : { x: pt.x, y: pt.y, angle };
      // fora do quadro, o item fica preso na borda (e um fantasma segue o ponteiro)
      next = clampInside(shape, target, width, height);
    }
    blocked = !!next && !isFreeSpot(shape, next, board);

    const outside = !inside && d.mode === 'move';
    if (outside && moved && onSlotDrop) markSlots(clientX, clientY, (slot) => slotAllows(item, slot, !!d.start));
    else clearSlotMarks();
    setGhost(outside && moved ? { x: clientX, y: clientY } : null);
    setDrag({ ...d, current: next, angle: next?.angle ?? angle, moved, outside, blocked });
  };

  /** Item que não está no quadro (fora da mochila) não equipa: primeiro volta para a mochila. */
  const slotAllows = (item: InventoryItem, slot: string, inBag: boolean) =>
    inBag && (canDropOnSlot ? canDropOnSlot(item, slot) : true);

  const endDrag = (clientX: number, clientY: number) => {
    const d = dragRef.current;
    setDrag(null);
    setGhost(null);
    clearSlotMarks();
    if (!d) return;
    const item = items.find((i) => i.id === d.id);
    if (!item) return;
    if (d.mode === 'move' && d.outside && d.moved) {
      const slot = onSlotDrop ? equipSlotAt(clientX, clientY)?.dataset.equipSlot : undefined;
      if (slot) {
        if (!d.start) onDropBlocked?.(OUTSIDE_BAG_MESSAGE);
        else if (!canDropOnSlot || canDropOnSlot(item, slot)) onSlotDrop!(item.id, slot);
        return; // o item continua onde estava na mochila
      }
      // solto fora da mochila: vai para "Fora da mochila" (quem já estava lá, fica)
      if (d.start) onMoveOut(item.id);
      return;
    }
    if (!d.moved && d.mode === 'move') return;
    if (d.blocked) {
      flashBlocked(item.id); // em cima de outro item: volta para onde estava
      return;
    }
    if (d.current && (!d.start || d.current.x !== d.start.x || d.current.y !== d.start.y || d.current.angle !== d.start.angle)) {
      onPlace(item.id, { x: round(d.current.x), y: round(d.current.y), angle: round(normAngle(d.current.angle)) });
    }
  };

  useEdgeAutoScroll(!!drag?.moved, boardRef, pointerRef);

  // girar com R / Shift+R durante o arrasto
  useEffect(() => {
    if (!drag) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== 'r') return;
      e.preventDefault();
      stepDrag(pointerRef.current.x, pointerRef.current.y, e.shiftKey ? -ROTATE_STEP : ROTATE_STEP);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  /** Gira um item parado (botões e roda do mouse); empurra para dentro se der. */
  const rotateItem = (id: string, delta: number) => {
    const item = items.find((i) => i.id === id);
    const p = placements.get(id);
    const shape = item && shapeOf(item);
    if (!item || !p || !shape) return;
    const board = boardFor(id);
    const r = pushOut(shape, { ...p, angle: p.angle + delta }, board);
    if (r && Math.hypot(r.x - p.x, r.y - p.y) < 0.9 && isFreeSpot(shape, r, board)) {
      onPlace(id, { x: round(r.x), y: round(r.y), angle: round(normAngle(r.angle)) });
    } else {
      flashBlocked(id);
    }
  };

  const [flash, setFlash] = useState<string | null>(null);
  const flashBlocked = (id: string) => {
    setFlash(id);
    window.setTimeout(() => setFlash((f) => (f === id ? null : f)), 320);
  };

  // roda do mouse gira o item sob o ponteiro (listener não passivo para não rolar o painel)
  useEffect(() => {
    const el = boardRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      const hit = itemAt(toUnits(e.clientX, e.clientY));
      if (!hit) return;
      e.preventDefault();
      const delta = e.deltaY > 0 ? ROTATE_STEP : -ROTATE_STEP;
      if (dragRef.current) stepDrag(e.clientX, e.clientY, delta);
      else rotateItem(hit.id, delta);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  });

  const selectedItem = items.find((i) => i.id === selected) ?? null;
  const selectedPlacement = selected ? placementOf(selected) : null;
  const draggingItem = drag ? items.find((i) => i.id === drag.id) : null;

  return (
    <div ref={wrapRef} className="eq-free mt-4 w-full">
      <div
        ref={boardRef}
        data-stow-target="main"
        className={`eq-free-board relative mx-auto touch-none select-none ${hovered && !drag ? 'cursor-grab' : ''} ${drag?.moved ? 'cursor-grabbing' : ''}`}
        style={{ width: width * unit, height: height * unit, '--u': `${unit}px` } as React.CSSProperties}
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          const hit = itemAt(toUnits(e.clientX, e.clientY));
          if (hit) beginDrag(e, hit, 'move');
          else setSelected(null);
        }}
        onPointerMove={(e) => {
          if (dragRef.current) stepDrag(e.clientX, e.clientY);
          else if (e.pointerType === 'mouse') setHovered(itemAt(toUnits(e.clientX, e.clientY))?.id ?? null);
        }}
        onPointerUp={(e) => endDrag(e.clientX, e.clientY)}
        onPointerCancel={(e) => endDrag(e.clientX, e.clientY)}
        onPointerLeave={() => !dragRef.current && setHovered(null)}
        onDoubleClick={(e) => {
          const hit = itemAt(toUnits(e.clientX, e.clientY));
          if (hit) onOpenItem(hit);
        }}
        onContextMenu={(e) => {
          const hit = itemAt(toUnits(e.clientX, e.clientY));
          if (hit) onItemContextMenu(e, hit);
        }}
      >
        {items.map((item) => {
          const p = placementOf(item.id);
          if (!p) return null;
          const { w, h } = itemSize(item);
          const isDrag = drag?.id === item.id;
          const state = [
            selected === item.id ? 'sel' : '',
            hovered === item.id && !drag ? 'hover' : '',
            isDrag && drag.moved ? 'drag' : '',
            (isDrag && drag.blocked) || flash === item.id ? 'blocked' : '',
            arriving.has(item.id) ? 'arrive' : '',
            isDrag && drag.outside && drag.moved ? 'away' : '',
          ].join(' ');
          return (
            <div
              key={item.id}
              className="eq-free-item pointer-events-none absolute"
              data-state={state}
              style={{
                left: (p.x - w / 2) * unit,
                top: (p.y - h / 2) * unit,
                width: w * unit,
                height: h * unit,
                transform: `rotate(${p.angle}deg)`,
                zIndex: isDrag ? 30 : selected === item.id ? 20 : 10,
              }}
            >
              {item.icon ? (
                <img src={item.icon} alt="" draggable={false} className="h-full w-full object-contain" />
              ) : (
                <div className="eq-free-card absolute inset-[6%] flex items-center justify-center p-1 text-center font-display text-sm uppercase leading-none text-black">
                  {item.name}
                </div>
              )}
              {badges[item.id] && <span className="eq-free-tag eq-ammo-tag" style={{ rotate: `${-p.angle}deg` }}>{badges[item.id]}</span>}
              {equippedIds.includes(item.id) && <span className="eq-free-tag">em uso</span>}
            </div>
          );
        })}

        {/* alça de girar do item escolhido */}
        {selectedItem && selectedPlacement && !drag?.moved && (() => {
          const { h } = itemSize(selectedItem);
          const rad = (selectedPlacement.angle * Math.PI) / 180;
          const dist = h / 2 + 0.3;
          const hx = selectedPlacement.x + Math.sin(rad) * dist;
          const hy = selectedPlacement.y - Math.cos(rad) * dist;
          return (
            <button
              type="button"
              aria-label="Girar item"
              className="eq-free-handle absolute z-40 flex items-center justify-center"
              style={{ left: hx * unit - 13, top: hy * unit - 13 }}
              onPointerDown={(e) => {
                e.stopPropagation();
                beginDrag(e, selectedItem, 'rotate');
              }}
              onPointerMove={(e) => dragRef.current && stepDrag(e.clientX, e.clientY)}
              onPointerUp={(e) => {
                e.stopPropagation();
                endDrag(e.clientX, e.clientY);
              }}
            >
              <RotateCw size={14} strokeWidth={2.4} />
            </button>
          );
        })()}
      </div>

      {/* fantasma seguindo o ponteiro fora da mochila (indo para um slot do corpo) */}
      {ghost && draggingItem?.icon && (
        <img
          src={draggingItem.icon}
          alt=""
          className="pointer-events-none fixed z-[120] opacity-80"
          style={{ left: ghost.x - unit, top: ghost.y - unit, width: unit * 2, height: unit * 2 }}
        />
      )}

      {/* item escolhido: nome e comandos (no celular não há roda nem botão direito) */}
      <div className="mx-auto mt-2 flex min-h-9 items-center justify-between gap-2 border-y border-primary/30 px-1 py-1" style={{ width: width * unit }}>
        {selectedItem ? (
          <>
            <span className="truncate font-display text-base uppercase leading-none text-white">{selectedItem.name}</span>
            <span className="flex shrink-0 items-center gap-1">
              <button type="button" className="eq-free-btn" aria-label="Girar para a esquerda" onClick={() => rotateItem(selectedItem.id, -ROTATE_STEP)}>
                <RotateCcw size={14} />
              </button>
              <button type="button" className="eq-free-btn" aria-label="Girar para a direita" onClick={() => rotateItem(selectedItem.id, ROTATE_STEP)}>
                <RotateCw size={14} />
              </button>
              <button type="button" className="eq-free-btn px-2 font-mono text-[10px] uppercase tracking-[0.15em]" onClick={() => onOpenItem(selectedItem)}>
                Editar
              </button>
            </span>
          </>
        ) : (
          <span className="font-mono text-[9px] uppercase tracking-[0.2em] text-white/40">
            Arraste para mover · roda ou alça para girar
          </span>
        )}
      </div>

      {/* fora da mochila: sempre à mostra; arrastar um item para fora do quadro deixa ele aqui
          (descartar, mochila menor, item que não coube) */}
      <div className="mx-auto mt-4" style={{ width: width * unit }}>
        <p className="mb-1.5 flex items-baseline justify-between font-mono text-[9px] font-bold uppercase tracking-[0.2em] text-primary">
          <span>Fora da mochila</span>
          {outsideItems.length > 0 && <span className="text-white/40">{outsideItems.length}</span>}
        </p>
        <div className="eq-free-outzone flex min-h-[4.5rem] flex-wrap items-center gap-2 p-2" data-drop={drag?.outside && drag.moved && drag.start ? '' : undefined}>
          {outsideItems.length === 0 && (
            <span className="w-full text-center font-mono text-[9px] uppercase tracking-[0.18em] text-white/35">
              {drag?.outside && drag.moved ? 'solte para deixar aqui' : 'arraste um item para fora da mochila'}
            </span>
          )}
          {outsideItems.map((item) => (
            <button
              key={item.id}
              type="button"
              title={item.name}
              data-state={arriving.has(item.id) ? 'arrive' : undefined}
              className={`eq-free-out relative h-14 w-14 touch-none ${drag?.id === item.id ? 'opacity-30' : ''}`}
              onPointerDown={(e) => {
                if (e.button !== 0) return;
                beginDrag(e, item, 'move');
              }}
              onPointerMove={(e) => dragRef.current && stepDrag(e.clientX, e.clientY)}
              onPointerUp={(e) => endDrag(e.clientX, e.clientY)}
              onContextMenu={(e) => onItemContextMenu(e, item)}
            >
              {item.icon ? (
                <img src={item.icon} alt={item.name} draggable={false} className="pointer-events-none h-full w-full object-contain" />
              ) : (
                <span className="eq-free-card absolute inset-1 flex items-center justify-center text-[9px] font-bold uppercase text-black">{item.name}</span>
              )}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Mantém o item dentro do quadro (sem olhar os outros itens). */
function clampInside(shape: FreeShape, p: FreePlacement, width: number, height: number): FreePlacement {
  const shift = boundsShift(placedEdge(shape, p), width, height);
  return shift ? { ...p, x: p.x + shift.x, y: p.y + shift.y } : p;
}

const round = (n: number) => Math.round(n * 1000) / 1000;
const normAngle = (a: number) => ((a % 360) + 360) % 360;
