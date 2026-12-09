import { describe, expect, it } from 'vitest';
import { REQUIRED_PERICIA, findPericiaTrainingDie } from './activeDefenseLogic';
import { buildPericias } from './pericias';

describe('perícias da defesa ativa', () => {
  it('Bloqueio usa Vigor, Esquiva usa Acrobacia, Aparar usa Luta', () => {
    expect(REQUIRED_PERICIA).toEqual({ bloqueio: 'Vigor', esquiva: 'Acrobacia', aparar: 'Luta' });
  });

  it('só conta perícia treinada (acima de d4)', () => {
    const { pericias } = buildPericias([{ id: 'vigor', training: 8 }]);
    expect(findPericiaTrainingDie(pericias, REQUIRED_PERICIA.bloqueio)).toBe(8);
    expect(findPericiaTrainingDie(pericias, REQUIRED_PERICIA.esquiva)).toBeNull();
  });
});
