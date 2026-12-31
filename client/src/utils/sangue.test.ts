import { describe, expect, it } from 'vitest';
import { createNex } from './nex';
import {
  alternarPista, createSangue, custoDaPresa, dadoDaPresa, escolherPresa, esperaFerver, estaFervendo,
  moldar, mudarDerramado, normalizeSangue, secarSangue, PISTAS_PRESA,
} from './sangue';

describe('sangue fervente', () => {
  const nex = { ...createNex(), poderes: [{ marco: 10, id: 'sangue.fervente' }] };

  it('só ferve abaixo da metade dos PV e com o poder', () => {
    expect(estaFervendo(nex, { current: 10, max: 20 })).toBe(false);
    expect(estaFervendo(nex, { current: 9, max: 20 })).toBe(true);
    expect(estaFervendo(nex, { current: 10, max: 21 })).toBe(true);
    expect(estaFervendo(createNex(), { current: 1, max: 20 })).toBe(false);
  });

  it('espera nova rolagem enquanto o último cair no máximo', () => {
    expect(esperaFerver(6, [5])).toBe(false);
    expect(esperaFerver(6, [6])).toBe(true);
    expect(esperaFerver(6, [6, 6])).toBe(true);
    expect(esperaFerver(6, [6, 6, 2])).toBe(false);
  });
});

describe('sangue vivo', () => {
  it('põe até três dados na mesa', () => {
    expect(mudarDerramado(createSangue(), 4).derramado).toBe(3);
    expect(mudarDerramado(createSangue(), -1).derramado).toBe(0);
  });
});

describe('espreitar a presa', () => {
  it('o dado vai de d4 a d12 com as quatro pistas', () => {
    let presa = escolherPresa('  O vulto ')!;
    expect(presa.nome).toBe('O vulto');
    const dados = [dadoDaPresa(presa)];
    for (const { id } of PISTAS_PRESA) dados.push(dadoDaPresa((presa = alternarPista(presa, id))));
    expect(dados).toEqual([4, 6, 8, 10, 12]);
    expect(dadoDaPresa(alternarPista(presa, 'rastro'))).toBe(10);
    expect(escolherPresa('  ')).toBeNull();
  });

  it('o primeiro uso da cena é grátis', () => {
    const presa = escolherPresa('x')!;
    expect(custoDaPresa(presa)).toBe(0);
    expect(custoDaPresa({ ...presa, usada: true })).toBe(1);
  });
});

describe('cena e ficha salva', () => {
  it('a cena nova seca o sangue e mantém a caçada', () => {
    const presa = { nome: 'x', pistas: ['sangue' as const], usada: true };
    const s = { ...moldar(mudarDerramado(createSangue(), 2), 'ferramenta'), pericia: 'Pontaria' as const, presa };
    expect(s.ferramentaPronta).toBe(true);
    expect(secarSangue(s)).toEqual({ ...createSangue(), pericia: 'Pontaria', presa: { ...presa, usada: false } });
  });

  it('lê a ficha e descarta o que não existe', () => {
    expect(normalizeSangue(undefined)).toEqual(createSangue());
    expect(normalizeSangue({ derramado: 9, forma: 'arma', ferramentaPronta: true, presa: { nome: 'x', pistas: ['nada', 'rastro'] } })).toEqual({
      derramado: 3, forma: 'arma', ferramentaPronta: false, pericia: 'Luta', presa: { nome: 'x', pistas: ['rastro'], usada: false },
    });
    expect(normalizeSangue({ presa: { nome: ' ' } }).presa).toBeNull();
  });
});
