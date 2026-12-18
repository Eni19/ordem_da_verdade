// Perseguição: a reserva de dados de fôlego (sempre d6) e os pontos de avanço (PA) da cena.
// Regra do autor em docs/regras/engenharia-reversa/16-perseguicao.md. O estado fica na cena da
// ficha (utils/cena), no campo `fuga`.
//
// A ficha não compara o teste com a DT: rola, mostra a RA e a RB, e o jogador diz se deu certo.

import { getAttributeStep, shiftAttributeDie, shiftPericiaDie } from './dice';

export interface Fuga {
  /** Dados de fôlego (d6), um por lugar no pulmão: true = inteiro, false = gasto. */
  reserva: boolean[];
  /** Pontos de avanço acumulados. */
  pa: number;
  /** Perícias já usadas para avançar: cada uma só vale uma vez, menos Atletismo. */
  periciasUsadas: string[];
  /** Usos de Esforço extra: o próximo custa um d4 de PV a mais. */
  esforcos: number;
}

export const FOLEGO_FACES = 6;
export const FOLEGO_RECUPERADO = 2;
export const PERICIA_LIVRE = 'atletismo';
const FOLEGO_MINIMO = 2;
export const FOLEGO_MAXIMO = 7;

/** Físico d4 = 2d6, d6 = 3d6 … d12 = 6d6, d20 (sobre-humano) = 7d6. */
export const folegoPorFisico = (fisico: number): number => getAttributeStep(fisico) + FOLEGO_MINIMO;

const cheia = (quantos: number): boolean[] => Array<boolean>(quantos).fill(true);

export const criarFuga = (fisico: number): Fuga => ({
  reserva: cheia(folegoPorFisico(fisico)),
  pa: 0,
  periciasUsadas: [],
  esforcos: 0,
});

/** Quantos dados de fôlego restam. */
export const folegoAtual = (fuga: Fuga): number => fuga.reserva.filter(Boolean).length;

/** O Físico mudou durante a cena: a reserva ganha dados inteiros ou perde os últimos. */
export function ajustarReserva(fuga: Fuga, fisico: number): Fuga {
  const tamanho = folegoPorFisico(fisico);
  if (tamanho === fuga.reserva.length) return fuga;
  return { ...fuga, reserva: [...fuga.reserva.slice(0, tamanho), ...cheia(Math.max(0, tamanho - fuga.reserva.length))] };
}

export const periciaGasta = (fuga: Fuga, periciaId: string): boolean => fuga.periciasUsadas.includes(periciaId);

/** Dados d4 de PV do próximo Esforço extra: 1, 2, 3… */
export const custoDoEsforco = (fuga: Fuga): number => fuga.esforcos + 1;

/** Aumento de passo no teste: sobe o dado da perícia; se ele já é d12, sobe o do atributo (até d12). */
export function subirPasso(atributo: number, pericia: number): { atributo: number; pericia: number } {
  if (pericia < 12) return { atributo, pericia: shiftPericiaDie(pericia, 1) };
  return { atributo: atributo < 12 ? shiftAttributeDie(atributo, 1) : atributo, pericia };
}

export interface Avanco {
  periciaId: string;
  /** Dados de fôlego gastos como bônus: os lugares deles na reserva. */
  folego: number[];
  esforco: boolean;
}

export const dadosBonus = (avanco: Avanco): number[] => avanco.folego.map(() => FOLEGO_FACES);

/** Gasta o que o avanço usa, na hora de rolar. */
export function gastarAvanco(fuga: Fuga, avanco: Avanco): Fuga {
  const livre = avanco.periciaId === PERICIA_LIVRE || periciaGasta(fuga, avanco.periciaId);
  return {
    ...fuga,
    reserva: fuga.reserva.map((inteiro, i) => inteiro && !avanco.folego.includes(i)),
    periciasUsadas: livre ? fuga.periciasUsadas : [...fuga.periciasUsadas, avanco.periciaId],
    esforcos: fuga.esforcos + (avanco.esforco ? 1 : 0),
  };
}

/** RA (maior dado) e RB (menor dado) do teste; dado anulado pelo Pavor vale 0. */
export function rolagens(valores: number[]): { ra: number; rb: number } {
  if (!valores.length) return { ra: 0, rb: 0 };
  return { ra: Math.max(...valores), rb: Math.min(...valores) };
}

export const ganharPa = (fuga: Fuga, pa: number): Fuga => ({ ...fuga, pa: fuga.pa + Math.max(0, pa) });

/** Recuperar fôlego: dois dados, sem passar da reserva inicial. */
export function recuperarFolego(fuga: Fuga): Fuga {
  let faltam = FOLEGO_RECUPERADO;
  return { ...fuga, reserva: fuga.reserva.map((inteiro) => inteiro || faltam-- > 0) };
}

export function normalizeFuga(raw: unknown): Fuga {
  const f = (raw && typeof raw === 'object' ? raw : {}) as Partial<Record<keyof Fuga, unknown>>;
  const inteiro = (v: unknown) => Math.max(0, Math.floor(Number(v)) || 0);
  const reserva = Array.isArray(f.reserva) ? f.reserva.slice(0, FOLEGO_MAXIMO).map(Boolean) : [];
  return {
    reserva: reserva.length >= FOLEGO_MINIMO ? reserva : cheia(FOLEGO_MINIMO),
    pa: inteiro(f.pa),
    periciasUsadas: Array.isArray(f.periciasUsadas) ? f.periciasUsadas.filter((p): p is string => typeof p === 'string') : [],
    esforcos: inteiro(f.esforcos),
  };
}
