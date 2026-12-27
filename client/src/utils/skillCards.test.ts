import { describe, expect, it } from 'vitest';
import { PROFILES, findProfileAbility } from '@/data/profiles';
import { patamarDoNivel } from './nivel';
import { BLANK_CARD, cardFromAbility, cardFromSkill, hashSeed, pickerCards, seededRandom, shortCost } from './skillCards';

describe('cartas de habilidade', () => {
  it('semente e aleatório são determinísticos', () => {
    expect(hashSeed('executor.impeto')).toBe(hashSeed('executor.impeto'));
    expect(hashSeed('a')).not.toBe(hashSeed('b'));
    const a = seededRandom(42);
    const b = seededRandom(42);
    const seqA = [a(), a(), a()];
    expect([b(), b(), b()]).toEqual(seqA);
    expect(seqA.every((v) => v >= 0 && v < 1)).toBe(true);
  });

  it('custo curto cabe na carta', () => {
    expect(shortCost('2 PD')).toBe('2 PD');
    expect(shortCost('—')).toBe('Livre');
    expect(shortCost('Espaços de ímpeto')).toBe('Ímpeto');
    expect(shortCost('uma ação completa')).toBe('uma ação…');
  });

  it('carta do catálogo: etiqueta, estatísticas e cor do perfil', () => {
    const card = cardFromAbility(PROFILES.executor.core, 'aprimorado');
    expect(card).toMatchObject({ name: 'Ímpeto', tag: 'Habilidade de perfil', color: PROFILES.executor.color, core: true });
    expect(card.stats.map((s) => s.value)).toEqual(['Ímpeto', 'Aprimorado', 'Executor']);
  });

  it('habilidade livre na ficha vira carta livre; do catálogo usa o catálogo', () => {
    const free = cardFromSkill({ id: '17', name: 'Faro', origin: 'Vocação', cost: '1 PD' });
    expect(free).toMatchObject({ name: 'Faro', tag: 'Habilidade livre', profile: null });
    expect(free.seed).toBe(cardFromSkill({ id: '17', name: 'Outro nome', origin: '', cost: '' }).seed);
    const catalog = cardFromSkill({ id: 'x', name: '', origin: '', cost: '', catalogId: 'analista.analise', rank: 'maximo' });
    expect(catalog.stats[1].value).toBe('Máximo');
  });

  it('carta da vocação mostra a escolha, o patamar e o custo do patamar', () => {
    const skill = { id: 'v', name: 'Focado', origin: 'Vocação', cost: '', catalogId: 'vocacao.focado' };
    const card = cardFromSkill(skill, { patamar: patamarDoNivel(4), escolha: 'mental' });
    expect(card).toMatchObject({ name: 'Focado', tag: 'Vocação · Mente' });
    expect(card.stats.map((s) => s.value)).toEqual(['3 PD', 'Veterano', 'Vocação']);
  });

  it('vitrine: perfil primeiro, carta em branco por último, marca as já aprendidas', () => {
    const list = pickerCards('vigilante', ['vigilante.prontidao']);
    expect(list[0]).toMatchObject({ known: true, card: { abilityId: 'vigilante.prontidao' } });
    expect(list).toHaveLength(1 + PROFILES.vigilante.abilities.length + 1);
    expect(list[list.length - 1].card).toBe(BLANK_CARD);
    expect(pickerCards(null, [])).toEqual([{ card: BLANK_CARD, known: false }]);
  });

  it('usa a ilustração própria quando existe e a arte gerada nas outras', () => {
    expect(cardFromAbility(findProfileAbility('executor.impeto')!).image).toBe('/skills/impeto/impeto1.webp');
    expect(cardFromAbility(findProfileAbility('executor.estoico')!).image).toBe('/skills/impeto/impeto7.webp');
    expect(BLANK_CARD.image).toBeUndefined();
  });

  it('numera as cartas na coleção do perfil', () => {
    expect(cardFromAbility(PROFILES.executor.core).number).toBe('01/09');
    expect(cardFromAbility(PROFILES.executor.abilities[0]).number).toBe('02/09');
  });
});
