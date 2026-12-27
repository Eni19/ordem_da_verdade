import { describe, expect, it } from 'vitest';
import { PATAMARES } from './patamares';
import { VOCACOES } from './vocacoes';

describe('vocações', () => {
  it('são 10, na ordem do d10 e sem id repetido', () => {
    expect(VOCACOES.map((v) => v.d10)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(new Set(VOCACOES.map((v) => v.id)).size).toBe(10);
  });

  it('seguem os valores do texto em cada patamar', () => {
    const valores = (id: string) => {
      const vocacao = VOCACOES.find((v) => v.id === id)!;
      return PATAMARES.map((p) => [vocacao.custos?.[p.id], vocacao.patamares[p.id]].filter(Boolean).join(': '));
    };
    expect(valores('focado')).toEqual(['2 PD: +d4', '3 PD: +d6', '4 PD: +d8', '5 PD: +d10']);
    expect(valores('marcial')).toEqual(['2 PD: +d6', '3 PD: +d8', '4 PD: +d10', '5 PD: +d12']);
    expect(valores('robusto')).toEqual(['+3 PV', '+6 PV', '+9 PV', '+12 PV']);
  });

  it('pedem escolha só em Focado, Marcial, Perito e Talentoso', () => {
    expect(VOCACOES.filter((v) => v.escolha).map((v) => v.id)).toEqual(['focado', 'marcial', 'perito', 'talentoso']);
  });
});
