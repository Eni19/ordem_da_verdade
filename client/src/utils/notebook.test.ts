import { describe, expect, it } from 'vitest';
import { NOTEBOOK_MAX, normalizeNotebook } from './notebook';

describe('caderno do investigador', () => {
  it('mantém o texto, corta no limite e ignora o que não é texto', () => {
    expect(normalizeNotebook('pista: a chave do porão')).toBe('pista: a chave do porão');
    expect(normalizeNotebook('x'.repeat(NOTEBOOK_MAX + 50))).toHaveLength(NOTEBOOK_MAX);
    expect(normalizeNotebook(undefined)).toBe('');
    expect(normalizeNotebook(42)).toBe('');
  });
});
