// Arrastar itens do inventário (grid ou mochila livre) até os slots do corpo.
import { useEffect, type RefObject } from 'react';

/** Slot do corpo sob o ponteiro (com uma folga em volta, para slots pequenos). */
export function equipSlotAt(x: number, y: number): HTMLElement | null {
  const pad = 14;
  for (const el of Array.from(document.querySelectorAll<HTMLElement>('[data-equip-slot]'))) {
    const r = el.getBoundingClientRect();
    if (x >= r.left - pad && x <= r.right + pad && y >= r.top - pad && y <= r.bottom + pad) return el;
  }
  return null;
}

/** Acende o slot sob o ponteiro (ok/no) e marca os que aceitam o item. */
export function markSlots(x: number, y: number, can: (slot: string) => boolean) {
  const hit = equipSlotAt(x, y);
  document.querySelectorAll<HTMLElement>('[data-equip-slot]').forEach((el) => {
    const slot = el.dataset.equipSlot!;
    if (can(slot)) el.dataset.dropCandidate = '';
    if (el === hit) el.dataset.drop = can(slot) ? 'ok' : 'no';
    else delete el.dataset.drop;
  });
}

export function clearSlotMarks() {
  document.querySelectorAll<HTMLElement>('[data-equip-slot]').forEach((el) => {
    delete el.dataset.drop;
    delete el.dataset.dropCandidate;
  });
}

/**
 * Enquanto `active`, rola o painel (ScrollArea que contém `anchor`) quando o ponteiro chega
 * perto da borda. Velocidade em px/s com o tempo real entre quadros.
 */
export function useEdgeAutoScroll(active: boolean, anchor: RefObject<HTMLElement | null>, pointer: RefObject<{ x: number; y: number }>) {
  useEffect(() => {
    if (!active) return;
    const viewport = anchor.current?.closest<HTMLElement>('[data-slot="scroll-area-viewport"]');
    if (!viewport) return;
    let raf = 0;
    let last = performance.now();
    const EDGE = 80;
    const MAX_SPEED = 900;
    const step = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const r = viewport.getBoundingClientRect();
      const y = pointer.current.y;
      if (y < r.top + EDGE) viewport.scrollTop -= MAX_SPEED * Math.min(1, (r.top + EDGE - y) / EDGE) * dt;
      else if (y > r.bottom - EDGE) viewport.scrollTop += MAX_SPEED * Math.min(1, (y - (r.bottom - EDGE)) / EDGE) * dt;
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [active, anchor, pointer]);
}
