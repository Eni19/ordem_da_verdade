import { describe, expect, it } from 'vitest';
import { PERICIA_CATALOG } from '@/data/pericias';
import {
  buildPericias,
  createDefaultPericias,
  getPericiaDie,
  isPericiaTrained,
  makePericiaEntry,
  matchPericia,
  matchPericiaName,
} from './pericias';

describe('catálogo de perícias', () => {
  it('tem 21 perícias; Aptidão e Ofício com campos', () => {
    expect(PERICIA_CATALOG).toHaveLength(21);
    expect(new Set(PERICIA_CATALOG.map((p) => p.id)).size).toBe(21);
    expect(PERICIA_CATALOG.find((p) => p.id === 'aptidao')?.fields?.map((f) => f.name)).toEqual([
      'Artes', 'Atualidades', 'Burocracia', 'Exatas', 'Humanas', 'Tática',
    ]);
    expect(PERICIA_CATALOG.find((p) => p.id === 'oficio')?.fields).toHaveLength(3);
    expect(PERICIA_CATALOG.map((p) => p.name)).toEqual(expect.arrayContaining(['Ocultismo', 'Pesquisar', 'Tecnologia']));
    expect(PERICIA_CATALOG.map((p) => p.name)).not.toEqual(expect.arrayContaining(['Bruxaria']));
  });

  it('ficha nova: todas em d4, Aptidão e Ofício sem campo', () => {
    const list = createDefaultPericias();
    expect(list).toHaveLength(21);
    expect(list.every((p) => p.training === 4)).toBe(true);
    expect(list.find((p) => p.id === 'aptidao')).toEqual({ id: 'aptidao', name: 'Aptidão', training: 4, field: undefined });
  });

  it('o rótulo leva o campo escolhido; campo inválido é ignorado', () => {
    expect(makePericiaEntry('aptidao', 8, 'exatas').name).toBe('Aptidão (Exatas)');
    expect(makePericiaEntry('aptidao', 8, 'alquimia').field).toBeUndefined();
    expect(makePericiaEntry('luta', 6)).toEqual({ id: 'luta', name: 'Luta', training: 6 });
  });
});

describe('carregar perícias salvas', () => {
  it('formato atual: treino e campo por id', () => {
    const { pericias, legacy } = buildPericias([
      { id: 'luta', name: 'Luta', training: 8 },
      { id: 'aptidao', name: 'Aptidão (Burocracia)', training: 6, field: 'burocracia' },
    ]);
    expect(getPericiaDie(pericias, 'luta')).toBe(8);
    expect(pericias.find((p) => p.id === 'aptidao')).toMatchObject({ training: 6, field: 'burocracia', name: 'Aptidão (Burocracia)' });
    expect(legacy).toEqual([]);
  });

  it('formato anterior (um campo por linha): fica o campo mais treinado', () => {
    const { pericias } = buildPericias([
      { id: 'aptidao.artes', name: 'Aptidão (Artes)', training: 6 },
      { id: 'aptidao.guerra', name: 'Aptidão (Guerra)', training: 10 },
      { id: 'oficio.alquimia', name: 'Ofício (Alquimia)', training: 4 },
      { id: 'bruxaria', name: 'Bruxaria', training: 8 },
      { id: 'inspecionar', name: 'Inspecionar', training: 6 },
    ]);
    expect(pericias.find((p) => p.id === 'aptidao')).toMatchObject({ training: 10, field: 'tatica' });
    expect(pericias.find((p) => p.id === 'oficio')).toMatchObject({ training: 4, field: 'alquimia' });
    expect(getPericiaDie(pericias, 'ocultismo')).toBe(8);
    expect(getPericiaDie(pericias, 'pesquisar')).toBe(6);
  });

  it('ficha antiga (lista livre): converte por nome e guarda o que não tem equivalente', () => {
    const { pericias, legacy } = buildPericias([
      { id: '0', name: 'Teste sem treinamento', training: 4, isGeneric: true },
      { id: '1', name: 'Luta', training: 6 },
      { id: '2', name: 'Pontaria', training: 8 },
      { id: '3', name: 'Ocultismo', training: 10 },
      { id: '4', name: 'Fortitude', training: 6 },
      { id: '5', name: 'Reflexos', training: 8 },
      { id: '6', name: 'Pilotagem', training: 10 },
      { id: '7', name: 'Nova Pericia', training: 4 },
    ]);
    expect(getPericiaDie(pericias, 'luta')).toBe(6);
    expect(getPericiaDie(pericias, 'pontaria')).toBe(8);
    expect(getPericiaDie(pericias, 'ocultismo')).toBe(10);
    expect(getPericiaDie(pericias, 'vigor')).toBe(6);
    expect(getPericiaDie(pericias, 'acrobacia')).toBe(8);
    expect(pericias).toHaveLength(21);
    expect(legacy).toEqual([{ id: '6', name: 'Pilotagem', training: 10 }]);
  });

  it('nomes sem acento e com campo também casam', () => {
    expect(matchPericiaName('PERCEPCAO')).toBe('percepcao');
    expect(matchPericia('Aptidão (Exatas)')).toEqual({ id: 'aptidao', field: 'exatas' });
    expect(matchPericia('Tática')).toEqual({ id: 'aptidao', field: 'tatica' });
    expect(matchPericiaName('Bruxaria')).toBe('ocultismo');
    expect(matchPericiaName('Inexistente')).toBeUndefined();
  });

  it('sem dados salvos: lista padrão', () => {
    expect(buildPericias(undefined).pericias).toEqual(createDefaultPericias());
  });

  it('treinada = acima de d4', () => {
    expect(isPericiaTrained(4)).toBe(false);
    expect(isPericiaTrained(6)).toBe(true);
    expect(isPericiaTrained(null)).toBe(false);
  });
});
