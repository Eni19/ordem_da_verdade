// Onda do Pavor: em vez de trocar as cores da ficha de uma vez, cada elemento
// troca de cor com um atraso proporcional à posição dele na tela, formando uma
// frente ondulada que "pinta" a ficha (direita → esquerda ao ativar; ao
// encerrar, a onda recua de volta para a direita).

export const PAVOR_WAVE_SWEEP_MS = 2600; // tempo para a frente atravessar a tela
export const PAVOR_WAVE_FADE_MS = 700; // tempo de troca de cor de cada elemento

const COLOR_PROPERTIES =
  'color, background-color, border-color, outline-color, text-decoration-color, fill, stroke, box-shadow';

let cleanupTimer: ReturnType<typeof setTimeout> | null = null;
let painted: HTMLElement[] = [];

const clearInlineTransitions = () => {
  painted.forEach((el) => {
    el.style.transitionProperty = '';
    el.style.transitionDuration = '';
    el.style.transitionTimingFunction = '';
    el.style.transitionDelay = '';
  });
  painted = [];
};

// Posição da frente da onda para um ponto da tela (0 = borda direita, onde a onda nasce; 1 = esquerda)
export const pavorWaveFront = (x: number, y: number) =>
  Math.min(1, Math.max(0, 1 - x + Math.sin(y * Math.PI * 3) * 0.04));

/** Aplica a troca de esquema (`apply`) em forma de onda. */
export function runPavorWave(apply: () => void, direction: 'forward' | 'backward') {
  if (cleanupTimer) clearTimeout(cleanupTimer);
  clearInlineTransitions();

  const width = window.innerWidth || 1;
  const height = window.innerHeight || 1;
  document.querySelectorAll<HTMLElement>('body *').forEach((el) => {
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) return;
    const x = (rect.left + rect.width / 2) / width;
    const y = (rect.top + rect.height / 2) / height;
    const front = pavorWaveFront(x, y);
    const delay = (direction === 'forward' ? front : 1 - front) * PAVOR_WAVE_SWEEP_MS;
    el.style.transitionProperty = COLOR_PROPERTIES;
    el.style.transitionDuration = `${PAVOR_WAVE_FADE_MS}ms`;
    el.style.transitionTimingFunction = 'ease-out';
    el.style.transitionDelay = `${Math.round(delay)}ms`;
    painted.push(el);
  });

  // Garante que as transições estejam registradas antes da troca de cores
  void document.body.offsetHeight;
  apply();

  cleanupTimer = setTimeout(clearInlineTransitions, PAVOR_WAVE_SWEEP_MS + PAVOR_WAVE_FADE_MS + 150);
}
