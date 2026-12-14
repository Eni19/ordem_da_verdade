import { describe, expect, it } from 'vitest';
import { NOTEBOOK_MAX, NOTEBOOK_MAX_LINES, clampNotebook, normalizeNotebook, notebookLines } from './notebook';

describe('caderno do investigador', () => {
  it('mantém o texto, corta no limite e ignora o que não é texto', () => {
    expect(normalizeNotebook('pista: a chave do porão')).toBe('pista: a chave do porão');
    expect(normalizeNotebook('x'.repeat(NOTEBOOK_MAX + 50))).toHaveLength(NOTEBOOK_MAX);
    expect(normalizeNotebook(undefined)).toBe('');
    expect(normalizeNotebook(42)).toBe('');
  });

  it('corta no limite de linhas (linhas vazias contam)', () => {
    const many = Array.from({ length: NOTEBOOK_MAX_LINES + 20 }, (_, i) => `linha ${i}`).join('\n');
    const clamped = clampNotebook(many);
    expect(notebookLines(clamped)).toBe(NOTEBOOK_MAX_LINES);
    expect(clampNotebook('\n'.repeat(500))).toBe('\n'.repeat(NOTEBOOK_MAX_LINES - 1));
    expect(notebookLines('')).toBe(0);
    expect(notebookLines('uma')).toBe(1);
  });
});
