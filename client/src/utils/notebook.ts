// Caderno do investigador: anotações livres do jogador, no slot que antes eram os bolsos.
// Fica na ficha como texto simples (campo `caderno`, vai para a coluna `extra` do banco).

/** Limite do caderno, em caracteres (umas duas páginas): a ficha não cresce sem fim. */
export const NOTEBOOK_MAX = 4000;
/** Limite de linhas: sem ele, dava para encher o caderno de quebras de linha vazias. */
export const NOTEBOOK_MAX_LINES = 100;

/** Aplica os dois limites: corta o que passar das linhas e depois dos caracteres. */
export function clampNotebook(text: string): string {
  const lines = text.split('\n');
  const kept = lines.length > NOTEBOOK_MAX_LINES ? lines.slice(0, NOTEBOOK_MAX_LINES).join('\n') : text;
  return kept.slice(0, NOTEBOOK_MAX);
}

/** Linhas do texto (texto vazio = 0). */
export const notebookLines = (text: string): number => (text ? text.split('\n').length : 0);

/** Texto do caderno ao carregar: só texto, dentro dos limites; qualquer outra coisa vira vazio. */
export function normalizeNotebook(raw: unknown): string {
  return typeof raw === 'string' ? clampNotebook(raw) : '';
}
