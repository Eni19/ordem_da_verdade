import { describe, expect, it } from 'vitest';
import { createProfileState } from './profiles';
import { createDefaultPericias } from './pericias';
import { CRIACAO_VAZIA, ESCOLHAS_VAZIAS, createProgressao, criarPersonagem, desfazerNivel, subirNivel, type FichaNivel } from './levelUp';
import {
  MARCOS_NEX, NEX_LIMITE, aprenderPoder, bloqueioPoder, corDoMarco, createNex, esquecerPoder, marcosPendentes,
  normalizeNex, poderDaCarta, proximoMarco, recuarNex, sincronizarBonusNex, subirNex, syncCartasNex, type NexState,
} from './nex';
import { PODERES, findPoder } from '@/data/elementos';

type Ficha = FichaNivel & { nex: NexState };
const make = (f: any) => ({ ...f });
const nova = (extra: Partial<Ficha> = {}): Ficha => ({
  nivel: 1,
  vocation: '',
  vocacaoEscolha: '',
  attributes: { físico: 8, mental: 6, emoção: 6 },
  pericias: createDefaultPericias(),
  skills: [],
  hp: { current: 20, max: 20 },
  sanity: { current: 10, max: 10 },
  profile: createProfileState('executor'),
  progressao: createProgressao(),
  nex: createNex(),
  ...extra,
});
const ate = (marco: number, f = nova()) => {
  while (f.nex.valor < marco) f = subirNex(f);
  return f;
};

describe('subir e recuar', () => {
  it('vai de 10 em 10 e para no limite', () => {
    const f = ate(NEX_LIMITE);
    expect(f.nex.valor).toBe(60);
    expect(f.hp).toEqual({ current: 32, max: 32 });
    expect(f.sanity).toEqual({ current: 22, max: 22 });
    expect(proximoMarco(60)).toBeNull();
    expect(subirNex(f)).toBe(f);
    expect(MARCOS_NEX.at(-1)).toBe(99);
  });

  it('recuar devolve PV, PD e o poder', () => {
    let f = ate(10, nova({ hp: { current: 5, max: 20 } }));
    f = aprenderPoder(f, { marco: 10, id: 'sangue.vivo' });
    expect(f.hp).toEqual({ current: 7, max: 22 });
    f = recuarNex(f);
    expect(f.hp).toEqual({ current: 5, max: 20 });
    expect(f.nex).toEqual(createNex());
    expect(recuarNex(f)).toBe(f);
  });

  it('50% não pede poder', () => {
    const f = ate(60);
    expect(marcosPendentes(f.nex)).toEqual([10, 20, 30, 40, 60]);
    expect(aprenderPoder(f, { marco: 50, id: 'sangue.arma' })).toBe(f);
  });
});

describe('poderes', () => {
  it('não repete poder, nem aceita marco não alcançado', () => {
    let f = aprenderPoder(ate(20), { marco: 10, id: 'sangue.arma' });
    expect(aprenderPoder(f, { marco: 20, id: 'sangue.arma' })).toBe(f);
    expect(aprenderPoder(f, { marco: 30, id: 'morte.surto' })).toBe(f);
    f = aprenderPoder(f, { marco: 10, id: 'morte.surto' });
    expect(f.nex.poderes).toEqual([{ marco: 10, id: 'morte.surto' }]);
  });

  it('Aprender ritual repete até metade do Mental', () => {
    let f = ate(40, nova({ attributes: { físico: 6, mental: 6, emoção: 6 } }));
    for (const marco of [10, 20, 30]) f = aprenderPoder(f, { marco, id: 'geral.ritual' });
    expect(f.nex.poderes).toHaveLength(3);
    expect(bloqueioPoder(f, findPoder('geral.ritual')!, 40)).toBe('Limite de 3 rituais');
  });

  it('o ponto do marco leva a cor do elemento', () => {
    const f = aprenderPoder(ate(10), { marco: 10, id: 'sangue.presa' });
    expect(corDoMarco(f.nex, 10)).toBe('#ff1744');
  });

  it('quatro habilidades por elemento, com ids únicos', () => {
    for (const grupo of ['sangue', 'morte', 'conhecimento', 'energia']) expect(PODERES.filter((p) => p.grupo === grupo)).toHaveLength(4);
    expect(new Set(PODERES.map((p) => p.id)).size).toBe(PODERES.length);
  });
});

describe('junto com atributos e nível', () => {
  it('level up e desfazer não mexem no que veio do NEX', () => {
    const f = ate(20, nova({ nivel: 3 }));
    const g = subirNivel(f, { ...ESCOLHAS_VAZIAS, distribuicao: 'equilibrado', atributo: 'físico' }, make);
    expect(g.hp.max).toBe(f.hp.max + 3 + 2);
    expect(desfazerNivel(g).hp).toEqual(f.hp);
  });

  it('criar o personagem depois não perde o bônus do NEX', () => {
    const f = criarPersonagem(ate(20), { ...CRIACAO_VAZIA, distribuicao: 'forte' });
    expect(f.hp.max).toBe(6 + 4 + 4);
    expect(f.sanity.max).toBe(6 + 2 + 4);
  });
});

describe('salvamento', () => {
  it('ficha antiga começa em 0%', () => {
    expect(normalizeNex(undefined)).toEqual(createNex());
  });

  it('ida e volta, descartando o que não vale', () => {
    const f = aprenderPoder(ate(30), { marco: 20, id: 'morte.surto' });
    expect(normalizeNex(JSON.parse(JSON.stringify(f.nex)))).toEqual(f.nex);
    const ruim = { valor: 25, poderes: [{ marco: 30, id: 'sangue.arma' }, { marco: 10, id: 'x' }, null, { marco: 20, id: 'geral.resistencia', escolha: 'morte' }] };
    expect(normalizeNex(ruim)).toEqual({ valor: 20, poderes: [], bonus: { pv: 0, pd: 0 } });
  });

  it('bônus de um poder que saiu do catálogo volta ao normal ao carregar', () => {
    const nex = normalizeNex({ valor: 10, poderes: [{ marco: 10, id: 'sangue.ferro' }], bonus: { pv: 10, pd: 2 } });
    const f = sincronizarBonusNex(nova({ nex, hp: { current: 30, max: 30 }, sanity: { current: 12, max: 12 } }));
    expect([f.hp.max, f.sanity.max]).toEqual([22, 12]);
  });
});

describe('cartas na área de habilidades', () => {
  const ids = (lista: Array<{ catalogId?: string }>) => lista.map((s) => s.catalogId);
  const livre = { catalogId: undefined };

  it('a nova vai para o fim, a trocada fica no lugar e a perdida sai', () => {
    let f = aprenderPoder(ate(20), { marco: 10, id: 'sangue.vivo' });
    let skills: any[] = syncCartasNex<any>([{ catalogId: 'executor.impeto' }], f.nex, make);
    skills = [skills[1], skills[0], livre]; // o jogador arrumou a mesa
    f = aprenderPoder(f, { marco: 20, id: 'geral.ritual' });
    f = aprenderPoder(f, { marco: 10, id: 'morte.surto' });
    skills = syncCartasNex<any>(skills, f.nex, make);
    expect(ids(skills)).toEqual(['nex.10.morte.surto', 'executor.impeto', undefined, 'nex.20.geral.ritual']);
    expect(syncCartasNex<any>(skills, f.nex, make)).toEqual(skills);
    skills = syncCartasNex<any>(skills, recuarNex(f).nex, make);
    expect(ids(skills)).toEqual(['nex.10.morte.surto', 'executor.impeto', undefined]);
  });

  it('esquecer o poder libera o marco e mantém o NEX', () => {
    const f = aprenderPoder(ate(20), { marco: 10, id: 'sangue.vivo' });
    const nex = esquecerPoder(f.nex, 10);
    expect(nex).toEqual({ ...f.nex, poderes: [] });
    expect(marcosPendentes(nex)).toEqual([10, 20]);
  });

  it('lê o marco e o poder da carta', () => {
    expect(poderDaCarta('nex.10.sangue.vivo')).toMatchObject({ marco: 10, poder: { id: 'sangue.vivo' } });
    expect(poderDaCarta('nex.10.nada')).toBeUndefined();
    expect(poderDaCarta('executor.impeto')).toBeUndefined();
  });
});
