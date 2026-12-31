import { describe, expect, it } from 'vitest';
import {
  aguentou, createEnergia, derrubar, desfazerDuelo, empilhar, podemSair, porBase, reerguer, fimDeCenaEnergia, igualarMaior, noMaximo, normalizeEnergia, terminarDuelo, trocarNumero,
} from './energia';

const d = (alvo: string, valor: number, faces: number) => ({ alvo, valor, faces });

describe('afortunado', () => {
  it('perder deixa o azar para o próximo teste, mesmo em outra cena', () => {
    const e = { ...createEnergia(), duelo: 'valendo' as const };
    expect(terminarDuelo(e, 'venceu')).toMatchObject({ azar: false, duelo: 'venceu' });
    const perdeu = terminarDuelo(e, 'perdeu');
    expect(perdeu.azar).toBe(true);
    expect(fimDeCenaEnergia(perdeu)).toMatchObject({ azar: true, duelo: null });
    expect(desfazerDuelo(perdeu)).toEqual(createEnergia());
  });

  it('iguala só um dado: o maior', () => {
    expect(igualarMaior([d('a', 3, 8), d('b', 6, 6), d('c', 5, 6)])).toEqual({ alvo: 'b', valor: 3 });
    expect(igualarMaior([d('a', 4, 8), d('b', 4, 6)])).toBeNull();
    expect(igualarMaior([])).toBeNull();
  });
});

describe('causalidade fortuita', () => {
  const base = porBase(createEnergia());

  it('empilha na ordem e não repete formato', () => {
    expect(base.torre).toEqual([6]);
    const e = aguentou(empilhar(aguentou(empilhar(base, 20)), 4));
    expect(e).toMatchObject({ torre: [6, 20, 4], empilhando: null });
    expect(podemSair(e.torre)).toEqual([8, 10, 12]);
    expect(podemSair([4, 6, 8, 10, 12, 20])).toEqual([]);
  });

  it('cair empilhando cobra agora; sem querer, no próximo teste', () => {
    expect(derrubar(empilhar(base, 8))).toMatchObject({ caiu: 'desafio', falhaCritica: false });
    const e = derrubar(base);
    expect(e).toMatchObject({ caiu: 'sem-querer', falhaCritica: true });
    expect(reerguer(e)).toEqual(base);
    expect(fimDeCenaEnergia(e)).toMatchObject({ torre: [], caiu: null, falhaCritica: true });
  });

  it('lê a torre salva na ordem, sem formato inválido nem repetido', () => {
    expect(normalizeEnergia({ torre: [6, 20, 7, 4, 20], empilhando: 20 })).toMatchObject({ torre: [6, 20, 4], empilhando: null });
    const e = derrubar(empilhar(aguentou(empilhar(base, 12)), 8));
    expect(normalizeEnergia(JSON.parse(JSON.stringify(e)))).toEqual(e);
  });
});

describe('golpe de sorte', () => {
  it('conta os dados no máximo, mesmo com valores diferentes', () => {
    expect(noMaximo([d('a', 8, 8), d('b', 4, 4), d('c', 5, 6)])).toEqual(['a', 'b']);
  });
  it('não conta o dado igualado pelo Afortunado nem número acima do dado', () => {
    expect(noMaximo([d('a', 4, 4), d('b', 4, 4)], ['b'])).toEqual(['a']);
    expect(noMaximo([d('a', 7, 6)])).toEqual([]);
  });
});

describe('número da sorte', () => {
  it('o valor do dado vira o número, uma vez por teste', () => {
    const e = trocarNumero(createEnergia(), 2, 10);
    expect(e).toMatchObject({ numero: 2, trocouNoTeste: 10 });
    expect(trocarNumero(e, 5, 10)).toBe(e);
    expect(trocarNumero(e, 5, 11).numero).toBe(5);
  });
});

describe('ficha salva', () => {
  it('aceita ficha sem o campo, corrige o inválido e preserva o válido', () => {
    expect(normalizeEnergia(undefined)).toEqual(createEnergia());
    expect(normalizeEnergia({ numero: 'x', duelo: 'fogo' })).toEqual(createEnergia());
    const cheio = terminarDuelo(trocarNumero(createEnergia(), 3, 99), 'perdeu');
    expect(normalizeEnergia(JSON.parse(JSON.stringify(cheio)))).toEqual(cheio);
  });
});
