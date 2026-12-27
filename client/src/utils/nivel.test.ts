import { describe, expect, it } from 'vitest';
import { ATTRIBUTE_DICE, PERICIA_DICE } from './dice';
import { dadosPermitidos, normalizeNivel, patamarDoNivel } from './nivel';

describe('nível e patamar', () => {
  it('cada nível cai no patamar da tabela', () => {
    const nomes = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => patamarDoNivel(n).id);
    expect(nomes).toEqual([
      'iniciante', 'iniciante', 'veterano', 'veterano', 'veterano', 'elite', 'elite', 'elite', 'lenda', 'lenda',
    ]);
  });

  it('nível salvo inválido ou fora da faixa é corrigido', () => {
    expect(normalizeNivel(undefined)).toBe(1);
    expect(normalizeNivel('x')).toBe(1);
    expect(normalizeNivel(0)).toBe(1);
    expect(normalizeNivel(42)).toBe(10);
    expect(normalizeNivel('7')).toBe(7);
  });

  it('dados vão até o máximo do patamar, mas o valor atual nunca some', () => {
    expect(dadosPermitidos(PERICIA_DICE, patamarDoNivel(1).dadoPericia, 4)).toEqual([4, 6]);
    expect(dadosPermitidos(PERICIA_DICE, patamarDoNivel(1).dadoPericia, 10)).toEqual([4, 6, 10]);
    expect(dadosPermitidos(ATTRIBUTE_DICE, patamarDoNivel(3).dadoAtributo, 6)).toEqual([4, 6, 8, 10]);
    expect(dadosPermitidos(ATTRIBUTE_DICE, patamarDoNivel(9).dadoAtributo, 20)).toEqual([4, 6, 8, 10, 12, 20]);
  });
});
