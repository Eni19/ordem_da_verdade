import { describe, expect, it } from 'vitest';
import { distribuirEspacos, getCategoria, normalizeRiqueza } from './riqueza';

describe('riqueza', () => {
  it('ficha sem o campo, ou com valor inválido, começa em Humilde', () => {
    expect(normalizeRiqueza(undefined)).toBe(2);
    expect(normalizeRiqueza(0)).toBe(2);
    expect(normalizeRiqueza(8)).toBe(2);
    expect(normalizeRiqueza('3')).toBe(2);
    expect(normalizeRiqueza(7)).toBe(7);
    expect(getCategoria(2).nome).toBe('Humilde');
  });

  it('itens nulos ou sem preço não ocupam espaço', () => {
    expect(distribuirEspacos(2, [0, undefined, 0]).ocupados).toEqual([0, 0, 0, 0, 0, 0]);
  });

  it('cada item ocupa primeiro o espaço do próprio preço', () => {
    expect(distribuirEspacos(2, [1, 2, 1])).toEqual({ ocupados: [2, 1, 0, 0, 0, 0], semEspaco: [0, 0, 0, 0, 0, 0] });
  });

  it('sem espaço do próprio preço, usa um maior, sem tirar o lugar dos mais caros', () => {
    // Humilde: 4 de preço I e 2 de preço II
    expect(distribuirEspacos(2, [1, 1, 1, 1, 1, 2])).toEqual({ ocupados: [4, 2, 0, 0, 0, 0], semEspaco: [0, 0, 0, 0, 0, 0] });
    expect(distribuirEspacos(2, [1, 1, 1, 1, 1, 2, 2]).semEspaco).toEqual([1, 0, 0, 0, 0, 0]);
  });

  it('item mais caro que qualquer espaço fica sem espaço', () => {
    expect(distribuirEspacos(2, [3])).toEqual({ ocupados: [0, 0, 0, 0, 0, 0], semEspaco: [0, 0, 1, 0, 0, 0] });
  });

  it('Rico e Magnata não têm limite de preço I; Magnata tem 2 de preço VI', () => {
    expect(distribuirEspacos(6, Array(50).fill(1))).toEqual({ ocupados: [50, 0, 0, 0, 0, 0], semEspaco: [0, 0, 0, 0, 0, 0] });
    expect(getCategoria(7).espacos).toEqual([Infinity, 3, 3, 3, 3, 2]);
  });
});
