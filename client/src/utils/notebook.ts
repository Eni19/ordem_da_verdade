// Caderno do investigador: anotações livres do jogador, no slot que antes eram os bolsos.
// Fica na ficha como texto simples (campo `caderno`, vai para a coluna `extra` do banco).

/** Limite do caderno, em caracteres (umas duas páginas): a ficha não cresce sem fim. */
export const NOTEBOOK_MAX = 4000;

/** Texto do caderno ao carregar: só texto, cortado no limite; qualquer outra coisa vira vazio. */
export function normalizeNotebook(raw: unknown): string {
  return typeof raw === 'string' ? raw.slice(0, NOTEBOOK_MAX) : '';
}
