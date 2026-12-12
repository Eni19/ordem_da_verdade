// Animação de guardar: o catálogo some e o recorte desliza até onde foi guardado (mochila ou
// bolsos). Simples de propósito. Usa Web Animations (tempo real).

const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export interface StowParams {
  /** O quadro do catálogo (DialogContent) e o fundo escuro dele. */
  content: HTMLElement | null;
  overlay: HTMLElement | null;
  /** Imagem do item de onde o voo sai. */
  art: HTMLImageElement | null;
  /** Para onde vai (a mochila livre, o grid ou a aba dos bolsos). */
  target: HTMLElement;
}

const center = (r: DOMRect) => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 });

/** Toca a animação e resolve quando o item chega (o catálogo já pode fechar). */
export function playStow({ content, overlay, art, target }: StowParams): Promise<void> {
  if (reduced()) return Promise.resolve();
  const DURATION = 420;
  const to = center(target.getBoundingClientRect());

  // o catálogo só some; o item desliza em linha reta até o destino, diminuindo
  const fade = { duration: 180, easing: 'ease-out', fill: 'forwards' } as const;
  content?.animate([{ opacity: 1 }, { opacity: 0 }], fade);
  overlay?.animate([{ opacity: 1 }, { opacity: 0 }], fade);
  if (!art) return new Promise((r) => window.setTimeout(r, 180));

  const from = art.getBoundingClientRect();
  const clone = art.cloneNode(true) as HTMLImageElement;
  Object.assign(clone.style, {
    position: 'fixed',
    left: `${from.left}px`,
    top: `${from.top}px`,
    width: `${from.width}px`,
    height: `${from.height}px`,
    margin: '0',
    zIndex: '300',
    pointerEvents: 'none',
    rotate: '0deg',
    filter: 'drop-shadow(0 10px 14px rgba(0,0,0,0.9))',
  });
  clone.removeAttribute('data-stow-art');
  document.body.appendChild(clone);
  const f = center(from);
  const end = Math.min(1, 70 / Math.max(1, from.width));
  const anim = clone.animate(
    [
      { transform: 'translate(0, 0) scale(1)', opacity: 1 },
      { transform: `translate(${to.x - f.x}px, ${to.y - f.y}px) scale(${end})`, opacity: 0.2 },
    ],
    { duration: DURATION, easing: 'cubic-bezier(0.4, 0, 0.2, 1)', fill: 'forwards' },
  );
  anim.finished.finally(() => clone.remove());
  return new Promise((r) => window.setTimeout(r, DURATION));
}
