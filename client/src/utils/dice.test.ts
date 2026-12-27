import { describe, expect, it } from 'vitest';
import { aplicarPassos, SEM_PASSOS } from './dice';

describe('passos mexidos à mão no teste', () => {
  it('sem passos, os dados ficam como estão', () => {
    expect(aplicarPassos(8, 6, SEM_PASSOS)).toEqual({ atributo: 8, pericia: 6 });
    expect(aplicarPassos(20, 12, SEM_PASSOS)).toEqual({ atributo: 20, pericia: 12 });
  });

  it('sobem e descem cada dado por conta própria', () => {
    expect(aplicarPassos(6, 6, { atributo: 1, pericia: -1 })).toEqual({ atributo: 8, pericia: 4 });
    expect(aplicarPassos(10, 4, { atributo: -2, pericia: 2 })).toEqual({ atributo: 6, pericia: 8 });
  });

  it('param em d4 e d12; só o d20 já existente passa disso', () => {
    expect(aplicarPassos(4, 4, { atributo: -1, pericia: -1 })).toEqual({ atributo: 4, pericia: 4 });
    expect(aplicarPassos(12, 12, { atributo: 1, pericia: 1 })).toEqual({ atributo: 12, pericia: 12 });
    expect(aplicarPassos(20, 6, { atributo: 1, pericia: 0 })).toEqual({ atributo: 20, pericia: 6 });
    expect(aplicarPassos(20, 6, { atributo: -1, pericia: 0 })).toEqual({ atributo: 12, pericia: 6 });
  });
});
