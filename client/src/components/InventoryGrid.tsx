import React, { useState, useRef, useEffect } from 'react';
import anime from 'animejs';
import { clearSlotMarks, equipSlotAt, markSlots, useEdgeAutoScroll } from './equipment/dragToSlot';
import type { Preco } from '@/data/riqueza';

export interface InventoryItem {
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
  tags?: { id: string; name: string; description: string }[];
  hasExtraEffect?: boolean;
  extraEffect?: string;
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

interface InventoryGridProps {
  containerId: string;
  title: string;
  cols: number;
  rows: number;
  items: InventoryItem[];
  cellSize?: number;
  onItemMove: (itemId: string, targetContainerId: string, position: { x: number, y: number }, rotation: number) => void;
  onItemClick: (item: InventoryItem) => void;
  onItemRightClick: (e: React.MouseEvent, item: InventoryItem) => void;
  onHeaderContextMenu?: (e: React.MouseEvent) => void;
  activeWeaponIds?: string[];
  /** Etiqueta por item (Dado de Munição). */
  badges?: Record<string, string>;
  /** Item solto sobre um slot do corpo (elemento com data-equip-slot) no painel de equipamento. */
  onSlotDrop?: (itemId: string, slot: string) => void;
  /** Se o item pode ir no slot; slots que aceitam acendem durante o arrasto. */
  canDropOnSlot?: (item: InventoryItem, slot: string) => boolean;
}

// Helper to get actual shape matrix after rotation
export const getRotatedShape = (shape: boolean[][], rotation: number): boolean[][] => {
  let result = shape;
  const turns = (rotation / 90) % 4;
  for (let t = 0; t < turns; t++) {
    const newShape: boolean[][] = [];
    const rows = result.length;
    const cols = result[0].length;
    for (let c = 0; c < cols; c++) {
      const newRow: boolean[] = [];
      for (let r = rows - 1; r >= 0; r--) {
        newRow.push(result[r][c]);
      }
      newShape.push(newRow);
    }
    result = newShape;
  }
  return result;
};

export default function InventoryGrid({
  containerId,
  title,
  cols,
  rows,
  items,
  cellSize = 40,
  onItemMove,
  onItemClick,
  onItemRightClick,
  onHeaderContextMenu,
  activeWeaponIds = [],
  badges = {},
  onSlotDrop,
  canDropOnSlot,
}: InventoryGridProps) {
  const gridRef = useRef<HTMLDivElement>(null);
  const totalRows = rows;
  // Sem sobrecarga (retirada em 2026-12-11): a largura é a das colunas do Físico.
  // Itens de fichas antigas que estavam na antiga zona de sobrecarga alargam o grid
  // até eles, para não sumirem.
  const totalCols = items.reduce((max, item) => {
    if (!item.position || !item.shape?.length) return max;
    return Math.max(max, item.position.x + getRotatedShape(item.shape, item.rotation || 0)[0].length);
  }, cols);

  // State para dragging
  const [draggedItem, setDraggedItem] = useState<InventoryItem | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [currentDragPos, setCurrentDragPos] = useState({ x: 0, y: 0 }); // Em pixels
  const [dragRotation, setDragRotation] = useState<number>(0);
  const dragRef = useRef<HTMLDivElement>(null);
  const pointerRef = useRef({ x: 0, y: 0 });

  // Arrastando perto da borda do painel, ele rola sozinho (para alcançar os slots do corpo).
  useEdgeAutoScroll(!!draggedItem && isDragging, gridRef, pointerRef);

  const [clickStartPos, setClickStartPos] = useState({ x: 0, y: 0 });

  const shakeRef = useRef({
    lastX: 0,
    direction: 0,
    count: 0,
    lastTime: 0,
    lastRotateTime: 0
  });

  // Track pointer up/move globally
  useEffect(() => {
    if (!draggedItem) return;

    const handlePointerMove = (e: PointerEvent) => {
      setCurrentDragPos({
        x: e.clientX - dragOffset.x,
        y: e.clientY - dragOffset.y,
      });

      // --- slots do corpo: acende o slot sob o ponteiro (ok = aceita, no = recusa) ---
      pointerRef.current = { x: e.clientX, y: e.clientY };
      if (draggedItem && onSlotDrop) {
        markSlots(e.clientX, e.clientY, (slot) => (canDropOnSlot ? canDropOnSlot(draggedItem, slot) : true));
      }

      if (dragRef.current) {
        anime.set(dragRef.current, {
          left: e.clientX - dragOffset.x,
          top: e.clientY - dragOffset.y,
        });
      }
      if (Math.abs(e.clientX - clickStartPos.x) > 3 || Math.abs(e.clientY - clickStartPos.y) > 3) {
        setIsDragging(true);
      }

      // Shake detection logic
      const now = Date.now();
      if (shakeRef.current.lastX === 0) shakeRef.current.lastX = e.clientX;
      const deltaX = e.clientX - shakeRef.current.lastX;

      // Reset if too much time passed between shakes
      if (now - shakeRef.current.lastTime > 350) {
        shakeRef.current.count = 0;
      }

      // Ignore micro tremors
      if (Math.abs(deltaX) > 30) {
        const newDirection = deltaX > 0 ? 1 : -1;
        if (shakeRef.current.direction !== 0 && shakeRef.current.direction !== newDirection) {
          shakeRef.current.count++;

          if (shakeRef.current.count >= 4 && now - shakeRef.current.lastRotateTime > 500) {
            setDragRotation(prev => (prev + 90) % 360);
            shakeRef.current.count = 0;
            shakeRef.current.lastRotateTime = now;
          }
        }
        shakeRef.current.direction = newDirection;
        shakeRef.current.lastTime = now;
        shakeRef.current.lastX = e.clientX;
      }
    };

    const handlePointerUp = (e: PointerEvent) => {
      handleDrop(e);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === 'r') {
        setDragRotation(prev => (prev + 90) % 360);
      }
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [draggedItem, dragOffset, dragRotation, clickStartPos]);

  const handlePointerDown = (e: React.PointerEvent, item: InventoryItem) => {
    e.stopPropagation();
    if (e.button !== 0) return; // Only left click

    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    setDragOffset({
      x: e.clientX - rect.left,
      y: e.clientY - rect.top
    });
    setCurrentDragPos({
      x: rect.left,
      y: rect.top
    });
    setClickStartPos({ x: e.clientX, y: e.clientY });
    setDragRotation(item.rotation);
    setIsDragging(false);
    setDraggedItem(item);

    shakeRef.current = {
      lastX: e.clientX,
      direction: 0,
      count: 0,
      lastTime: Date.now(),
      lastRotateTime: 0
    };
  };

  const handleDrop = (e: PointerEvent) => {
    if (!draggedItem) return;

    // Solto sobre um slot do corpo: equipa (ou volta para o lugar, se o slot recusa)
    // o fantasma (dragRef) só existe depois que o arrasto começou de fato
    const slotEl = onSlotDrop && dragRef.current ? equipSlotAt(e.clientX, e.clientY) : null;
    clearSlotMarks();
    if (slotEl) {
      const slot = slotEl.dataset.equipSlot!;
      const ok = canDropOnSlot ? canDropOnSlot(draggedItem, slot) : true;
      if (ok) {
        onSlotDrop!(draggedItem.id, slot);
        if (dragRef.current) {
          const clone = dragRef.current.cloneNode(true) as HTMLElement;
          document.body.appendChild(clone);
          const rect = slotEl.getBoundingClientRect();
          anime({
            targets: clone,
            left: rect.left + rect.width / 2 - clone.offsetWidth / 2,
            top: rect.top + rect.height / 2 - clone.offsetHeight / 2,
            scale: 0.4,
            opacity: 0,
            duration: 320,
            easing: 'easeInBack',
            complete: () => clone.remove(),
          });
        }
      }
      setDraggedItem(null);
      setIsDragging(false);
      return;
    }

    // Hide the drag wrapper temporarily to ensure elementsFromPoint gets the underlying elements
    const dragWrapper = dragRef.current;
    if (dragWrapper) dragWrapper.style.display = 'none';

    const elements = Array.from(document.elementsFromPoint(e.clientX, e.clientY));

    if (dragWrapper) dragWrapper.style.display = '';

    const gridEl = elements.find(el => el instanceof HTMLElement && el.classList.contains('inventory-grid')) as HTMLElement;

    if (gridEl) {
      const targetContainerId = gridEl.dataset.containerId!;
      const gridRect = gridEl.getBoundingClientRect();

      const relX = e.clientX - dragOffset.x - gridRect.left;
      const relY = e.clientY - dragOffset.y - gridRect.top;

      let col = Math.round(relX / cellSize);
      let row = Math.round(relY / cellSize);

      // Clamp bounds so it doesn't drop outside
      const movedShape = getRotatedShape(draggedItem.shape, dragRotation);
      const mRows = movedShape.length;
      const mCols = movedShape[0].length;

      const targetCols = parseInt(gridEl.dataset.cols || '10');
      const targetRows = parseInt(gridEl.dataset.rows || '10');

      if (col < 0) col = 0;
      if (row < 0) row = 0;
      if (col + mCols > targetCols) col = targetCols - mCols;
      if (row + mRows > targetRows) row = targetRows - mRows;

      if (col >= 0 && row >= 0) {
        onItemMove(draggedItem.id, targetContainerId, { x: col, y: row }, dragRotation);
      }
    } else {
      // Se soltou fora de qualquer grid, "snap back"
      if (draggedItem.position) {
        onItemMove(draggedItem.id, draggedItem.containerId, draggedItem.position, draggedItem.rotation);
      }
    }

    setDraggedItem(null);
  };

  const getItemColor = (item: InventoryItem) => {
    let hash = 0;
    for (let i = 0; i < item.id.length; i++) {
      hash = item.id.charCodeAt(i) + ((hash << 5) - hash);
    }
    hash = Math.abs(hash);
    if (item.type === 'weapon') {
      return `var(--primary)`;
    } else if (item.type === 'backpack' || item.type === 'quick_draw') {
      const hue = 30 + (hash % 20);
      return `hsl(${hue}, 80%, 40%)`;
    } else {
      const hue = 130 + (hash % 30);
      return `hsl(${hue}, 70%, 35%)`;
    }
  };

  // Render Item
  const renderItemBlocks = (item: InventoryItem, isDragging: boolean = false) => {
    const rotationToUse = isDragging ? dragRotation : item.rotation;
    const rotatedShape = getRotatedShape(item.shape, rotationToUse);
    const blocks = [];

    const bgColor = getItemColor(item);

    for (let r = 0; r < rotatedShape.length; r++) {
      for (let c = 0; c < rotatedShape[r].length; c++) {
        if (rotatedShape[r][c]) {
          const hasTop = r > 0 && rotatedShape[r - 1][c];
          const hasBottom = r < rotatedShape.length - 1 && rotatedShape[r + 1][c];
          const hasLeft = c > 0 && rotatedShape[r][c - 1];
          const hasRight = c < rotatedShape[r].length - 1 && rotatedShape[r][c + 1];

          blocks.push(
            <div
              key={`${r}-${c}`}
              className="absolute pointer-events-auto cursor-grab active:cursor-grabbing"
              style={{
                width: cellSize,
                height: cellSize,
                left: c * cellSize,
                top: r * cellSize,
                backgroundColor: activeWeaponIds.includes(item.id) 
                  ? 'rgba(234, 179, 8, 0.2)' 
                  : (item.icon ? `color-mix(in srgb, ${bgColor} 30%, transparent)` : bgColor),
                borderWidth: item.icon ? '0px' : '2px',
                boxSizing: 'border-box',
                borderTop: hasTop ? 'none' : '2px solid rgba(0,0,0,0.8)',
                borderBottom: hasBottom ? 'none' : '2px solid rgba(0,0,0,0.8)',
                borderLeft: hasLeft ? 'none' : '2px solid rgba(0,0,0,0.8)',
                borderRight: hasRight ? 'none' : '2px solid rgba(0,0,0,0.8)',
                borderTopLeftRadius: !hasTop && !hasLeft ? '8px' : '0',
                borderTopRightRadius: !hasTop && !hasRight ? '8px' : '0',
                borderBottomLeftRadius: !hasBottom && !hasLeft ? '8px' : '0',
                borderBottomRightRadius: !hasBottom && !hasRight ? '8px' : '0',
              }}
            />
          );
        }
      }
    }
    return blocks;
  };

  return (
    <div className="mb-8 flex flex-col items-center">
      <div
        className="flex items-center justify-between mb-2 w-full"
        style={{ maxWidth: totalCols * cellSize + 4 }}
      >
        <h3
          className="text-green-400 font-bold uppercase tracking-widest text-xs flex items-center gap-2 drag-handle select-none cursor-move"
          onContextMenu={onHeaderContextMenu}
        >
          {title}
        </h3>
      </div>

      <div
        ref={gridRef}
        className={`inventory-grid relative border-2 drag-handle transition-colors duration-500 bg-green-950/20 border-green-800`}
        data-container-id={containerId}
        data-cols={totalCols}
        data-rows={totalRows}
        style={{
          width: totalCols * cellSize + 4, // +4 for borders
          height: totalRows * cellSize + 4,
          backgroundImage: `
            linear-gradient(to right, rgba(34, 197, 94, 0.1) 1px, transparent 1px),
            linear-gradient(to bottom, rgba(34, 197, 94, 0.1) 1px, transparent 1px)
          `,
          backgroundSize: `${cellSize}px ${cellSize}px`,
        }}
      >
        {/* Itens */}
        {items.map(item => {
          if (!item.position) return null;
          const isDraggingThis = item.id === draggedItem?.id && isDragging;

          const rotatedShape = getRotatedShape(item.shape, item.rotation);
          const mRows = rotatedShape.length;
          const mCols = rotatedShape[0].length;

          // Verificar se é um retângulo perfeito (ou quadrado)
          let isPerfectRectangle = true;
          for (let r = 0; r < mRows; r++) {
            for (let c = 0; c < mCols; c++) {
              if (!rotatedShape[r][c]) {
                isPerfectRectangle = false;
                break;
              }
            }
            if (!isPerfectRectangle) break;
          }

          let cx = 0, cy = 0, isVerticalText = false, maxPixels = 0;

          if (isPerfectRectangle) {
            cx = (mCols - 1) / 2;
            cy = (mRows - 1) / 2;
            isVerticalText = mRows > mCols;
            maxPixels = isVerticalText ? (mRows * cellSize) - 6 : (mCols * cellSize) - 6;
          } else {
            // Lógica do maior eixo para formatos irregulares (L, T, etc)
            let maxRun = 0;
            let bestIsVertical = false;
            let bestIdx = 0;

            for (let c = 0; c < mCols; c++) {
              let run = 0;
              for (let r = 0; r < mRows; r++) { if (rotatedShape[r][c]) run++; }
              if (run > maxRun) { maxRun = run; bestIsVertical = true; bestIdx = c; }
            }
            for (let r = 0; r < mRows; r++) {
              let run = 0;
              for (let c = 0; c < mCols; c++) { if (rotatedShape[r][c]) run++; }
              if (run >= maxRun) { maxRun = run; bestIsVertical = false; bestIdx = r; }
            }

            let startPos = -1, endPos = -1;
            if (bestIsVertical) {
              for (let r = 0; r < mRows; r++) {
                if (rotatedShape[r][bestIdx]) { if (startPos === -1) startPos = r; endPos = r; }
              }
            } else {
              for (let c = 0; c < mCols; c++) {
                if (rotatedShape[bestIdx][c]) { if (startPos === -1) startPos = c; endPos = c; }
              }
            }

            const centerCoord = (startPos + endPos) / 2;
            cx = bestIsVertical ? bestIdx : centerCoord;
            cy = bestIsVertical ? centerCoord : bestIdx;
            isVerticalText = bestIsVertical;
            maxPixels = (maxRun * cellSize) - 6;
          }

          return (
            <div
              key={item.id}
              draggable={false}
              className={`absolute hover:brightness-125 transition-all select-none pointer-events-none ${isDraggingThis ? 'opacity-30' : ''}`}
              style={{
                left: item.position.x * cellSize,
                top: item.position.y * cellSize,
                width: mCols * cellSize,
                height: mRows * cellSize,
                userSelect: 'none',
                WebkitUserSelect: 'none',
              }}
              onDragStart={(e) => e.preventDefault()}
              onPointerDown={(e) => handlePointerDown(e, item)}
              onClick={(e) => {
                if (Math.abs(e.clientX - clickStartPos.x) < 5 && Math.abs(e.clientY - clickStartPos.y) < 5) {
                  onItemClick(item);
                }
              }}
              onContextMenu={(e) => onItemRightClick(e, item)}
            >
              {item.icon && (
                <svg width="0" height="0" className="absolute pointer-events-none">
                  <defs>
                    <clipPath id={`clip-${item.id}`}>
                      {rotatedShape.map((row, r) =>
                        row.map((isActive, c) =>
                          isActive ? <rect key={`${r}-${c}`} x={c * cellSize} y={r * cellSize} width={cellSize} height={cellSize} /> : null
                        )
                      )}
                    </clipPath>
                  </defs>
                </svg>
              )}

              {renderItemBlocks(item)}
              {/* Icon Overlay */}
              {item.icon && (
                <div
                  className="absolute pointer-events-none"
                  style={{
                    left: 0,
                    top: 0,
                    width: mCols * cellSize,
                    height: mRows * cellSize,
                    clipPath: `url(#clip-${item.id})`
                  }}
                >
                  <div
                    className="absolute pointer-events-none flex items-center justify-center"
                    style={{
                      left: '50%',
                      top: '50%',
                      width: (item.rotation === 90 || item.rotation === 270) ? mRows * cellSize : mCols * cellSize,
                      height: (item.rotation === 90 || item.rotation === 270) ? mCols * cellSize : mRows * cellSize,
                      transform: `translate(-50%, -50%) rotate(${item.rotation}deg)`,
                    }}
                  >
                    <img
                      src={item.icon}
                      alt={item.name}
                      className="w-full h-full object-contain opacity-100 drop-shadow-[0_0_8px_rgba(0,0,0,1)]"
                    />
                  </div>
                </div>
              )}

              {/* Item Name Overlay along longest axis */}
              {!item.icon && (
                <div
                  className="absolute pointer-events-none flex items-center justify-center"
                  style={{
                    left: cx * cellSize + cellSize / 2,
                    top: cy * cellSize + cellSize / 2,
                    transform: `translate(-50%, -50%) ${isVerticalText ? 'rotate(-90deg)' : ''}`,
                  }}
                >
                  <span
                    className="text-[10px] font-bold text-white drop-shadow-md text-center block overflow-hidden text-ellipsis whitespace-nowrap"
                    style={{
                      textShadow: '0 0 4px black, 0 0 4px black, 0 0 4px black',
                      maxWidth: maxPixels,
                    }}
                    title={item.name}
                  >
                    {item.name}
                  </span>
                </div>
              )}

              {badges[item.id] && <span className="eq-free-tag eq-ammo-tag z-10">{badges[item.id]}</span>}

              {/* Status de Equipada para Armas */}
              {activeWeaponIds.includes(item.id) && (
                <div className="absolute top-1 right-1 bg-yellow-500 text-black text-[8px] font-bold px-1 rounded shadow z-10 pointer-events-none">
                  EQP
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Item sendo arrastado */}
      {draggedItem && isDragging && (
        <div
          ref={dragRef}
          className="fixed pointer-events-none z-[100] opacity-80 scale-105"
          style={{
            left: currentDragPos.x,
            top: currentDragPos.y,
            width: getRotatedShape(draggedItem.shape, dragRotation)[0].length * cellSize,
            height: getRotatedShape(draggedItem.shape, dragRotation).length * cellSize,
          }}
        >
          {draggedItem.icon && (
            <svg width="0" height="0" className="absolute pointer-events-none">
              <defs>
                <clipPath id={`clip-drag-${draggedItem.id}`}>
                  {getRotatedShape(draggedItem.shape, dragRotation).map((row, r) =>
                    row.map((isActive, c) =>
                      isActive ? <rect key={`${r}-${c}`} x={c * cellSize} y={r * cellSize} width={cellSize} height={cellSize} /> : null
                    )
                  )}
                </clipPath>
              </defs>
            </svg>
          )}
          {renderItemBlocks(draggedItem, true)}
          {draggedItem.icon && (() => {
            const mRows = getRotatedShape(draggedItem.shape, dragRotation).length;
            const mCols = getRotatedShape(draggedItem.shape, dragRotation)[0].length;
            return (
              <div
                className="absolute pointer-events-none"
                style={{
                  left: 0,
                  top: 0,
                  width: mCols * cellSize,
                  height: mRows * cellSize,
                  clipPath: `url(#clip-drag-${draggedItem.id})`
                }}
              >
                <div
                  className="absolute pointer-events-none flex items-center justify-center"
                  style={{
                    left: '50%',
                    top: '50%',
                    width: (dragRotation === 90 || dragRotation === 270) ? mRows * cellSize : mCols * cellSize,
                    height: (dragRotation === 90 || dragRotation === 270) ? mCols * cellSize : mRows * cellSize,
                    transform: `translate(-50%, -50%) rotate(${dragRotation}deg)`,
                  }}
                >
                  <img
                    src={draggedItem.icon}
                    alt={draggedItem.name}
                    className="w-full h-full object-contain opacity-100 drop-shadow-[0_0_8px_rgba(0,0,0,1)]"
                  />
                </div>
              </div>
            );
          })()}
          <div className="absolute -bottom-8 left-1/2 -translate-x-1/2 bg-black/90 px-3 py-1.5 rounded-md text-[10px] text-green-400 whitespace-nowrap font-bold tracking-widest border border-green-500/50 shadow-[0_0_15px_rgba(0,0,0,0.8)]">
            APERTE <span className="text-white">R</span> PARA GIRAR
          </div>
        </div>
      )}
    </div>
  );
}
