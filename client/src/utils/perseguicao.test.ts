import { describe, expect, it } from 'vitest';
import { criarCena, normalizeCena } from './cena';
import {
  ajustarReserva,
  criarFuga,
  custoDoEsforco,
  dadosBonus,
  folegoAtual,
  folegoPorFisico,
  ganharPa,
  gastarAvanco,
  normalizeFuga,
  periciaGasta,
  recuperarFolego,
  rolagens,
  subirPasso,
  type Avanco,
} from './perseguicao';

const avanco = (p: Partial<Avanco> = {}): Avanco => ({ periciaId: 'atletismo', folego: [], esforco: false, ...p });

describe('perseguição', () => {
  it('o fôlego sai do Físico: d4 = 2 … d12 = 6, d20 = 7', () => {
    expect([4, 6, 8, 10, 12, 20].map(folegoPorFisico)).toEqual([2, 3, 4, 5, 6, 7]);
  });

  it('a reserva acompanha o Físico sem devolver o que já foi gasto', () => {
    const f = gastarAvanco(criarFuga(6), avanco({ folego: [0] }));
    expect(ajustarReserva(f, 10).reserva).toEqual([false, true, true, true, true]);
    expect(ajustarReserva(f, 4).reserva).toEqual([false, true]);
    expect(ajustarReserva(f, 6)).toBe(f);
  });

  it('gasta exatamente o dado marcado', () => {
    expect(gastarAvanco(criarFuga(6), avanco({ folego: [1] })).reserva).toEqual([true, false, true]);
  });

  it('avançar gasta o fôlego e conta as perícias, menos Atletismo', () => {
    let f = gastarAvanco(criarFuga(8), avanco({ folego: [0, 1, 2] }));
    expect(f).toMatchObject({ reserva: [false, false, false, true], periciasUsadas: [] });
    f = gastarAvanco(f, avanco({ periciaId: 'acrobacia' }));
    expect(periciaGasta(f, 'acrobacia')).toBe(true);
    expect(periciaGasta(f, 'atletismo')).toBe(false);
  });

  it('o fôlego gasto entra como d6 de bônus', () => {
    expect(dadosBonus(avanco({ folego: [0, 3] }))).toEqual([6, 6]);
    expect(dadosBonus(avanco())).toEqual([]);
  });

  it('cada esforço extra custa um d4 a mais', () => {
    const f = criarFuga(4);
    expect(custoDoEsforco(f)).toBe(1);
    expect(custoDoEsforco(gastarAvanco(gastarAvanco(f, avanco({ esforco: true })), avanco({ esforco: true })))).toBe(3);
  });

  it('o passo sobe a perícia e, se ela já é d12, o atributo', () => {
    expect(subirPasso(6, 4)).toEqual({ atributo: 6, pericia: 6 });
    expect(subirPasso(8, 12)).toEqual({ atributo: 10, pericia: 12 });
    expect(subirPasso(12, 12)).toEqual({ atributo: 12, pericia: 12 });
  });

  it('RA é o maior dado, RB o menor, e eles viram PA', () => {
    expect(rolagens([5, 2, 6])).toEqual({ ra: 6, rb: 2 });
    expect(ganharPa(ganharPa(criarFuga(4), 6), 2).pa).toBe(8);
  });

  it('recuperar devolve dois, até a reserva inicial', () => {
    const f = { ...criarFuga(6), reserva: [false, false, false] };
    expect(folegoAtual(recuperarFolego(f))).toBe(2);
    expect(folegoAtual(recuperarFolego(recuperarFolego(f)))).toBe(3);
  });

  it('a cena salva vai e volta; valores estranhos são contidos', () => {
    const c = criarCena('perseguicao', 100, 10);
    expect(c.fuga).toEqual(criarFuga(10));
    expect(normalizeCena(JSON.parse(JSON.stringify(c)))).toEqual(c);
    expect(criarCena('furtividade', 100, 10).fuga).toBeUndefined();
    expect(normalizeFuga({ reserva: [true, 0, 1], pa: -3, periciasUsadas: [1, 'luta'] })).toEqual({
      reserva: [true, false, true],
      pa: 0,
      periciasUsadas: ['luta'],
      esforcos: 0,
    });
    expect(normalizeFuga(null).reserva).toHaveLength(2);
  });
});
