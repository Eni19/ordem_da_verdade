// Mochila principal: define as linhas do inventário; as colunas vêm do degrau de Físico.

export type MainContainer = 'bolsos' | 'mochila_simples' | 'mochila_tatica' | 'mala';

export const MAIN_CONTAINER_OPTIONS: Array<{ id: MainContainer; label: string; rows: number; art?: string }> = [
  { id: 'bolsos', label: 'Bolsos comuns', rows: 2 },
  { id: 'mochila_simples', label: 'Mochila simples', rows: 4, art: '/itens/mochilas/mochila-simples.webp' },
  { id: 'mochila_tatica', label: 'Mochila tática', rows: 6, art: '/itens/mochilas/mochila-tatica.webp' },
  { id: 'mala', label: 'Mala cargueira', rows: 8, art: '/itens/mochilas/mala-cargueira.webp' },
];

/** Fichas antigas: a mochila militar (10 linhas) saiu em 2026-12-12 e vira a mala cargueira. */
export function normalizeMainContainer(value: unknown): MainContainer | undefined {
  if (value === 'mochila_militar') return 'mala';
  return MAIN_CONTAINER_OPTIONS.some((o) => o.id === value) ? (value as MainContainer) : undefined;
}

export function getContainerRows(type: string | undefined): number {
  return MAIN_CONTAINER_OPTIONS.find((o) => o.id === type)?.rows ?? 4;
}

/** Colunas do inventário pelo degrau de Físico (d4 = 4 … d12+ = 8). */
export function getContainerCols(fisicoStep: number): number {
  return Math.max(4, Math.min(8, 4 + fisicoStep));
}
