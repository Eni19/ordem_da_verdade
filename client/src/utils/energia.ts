// Mecânica das habilidades de Energia (texto em data/elementos/energia.ts; regra do autor em
// docs/regras/engenharia-reversa/10-habilidades-de-elemento.md). A Afinidade ainda não existe na ficha.
//
// Na ficha: campo `energia` (vai para `extra`). Ter ou não cada poder vem de `nex.poderes`.

/** Desafiar para o jokenpô. */
export const CUSTO_DESAFIO = 1;
/** Girar o dado da torre: este PD não volta, nem se ela aguentar. */
export const CUSTO_EMPILHAR = 1;
/** O dado que cada resultado do d6 manda empilhar. */
export const FORMATOS_DA_TORRE = [4, 6, 8, 10, 12, 20];
export const BASE_DA_TORRE = 6;
/** O número da sorte volta a este no começo de cada sessão. */
export const NUMERO_INICIAL = 7;

const DUELOS = ['valendo', 'venceu', 'perdeu'] as const;
export type Duelo = (typeof DUELOS)[number];

export interface EnergiaState {
  /** Número da sorte. */
  numero: number;
  /** O teste que já trocou um dado pelo número. */
  trocouNoTeste: number | null;
  /** Afortunado: o jokenpô desta cena, jogado com as mãos de verdade (null = ainda não desafiou). */
  duelo: Duelo | null;
  /** Perdeu o jokenpô: no próximo teste, o maior dado vira o menor. */
  azar: boolean;
  /** Causalidade fortuita: os dados na ordem em que foram empilhados, da base para cima (vazia = sem torre). */
  torre: number[];
  /** O dado que saiu e ainda está sendo empilhado. */
  empilhando: number | null;
  /** A torre caiu nesta cena: ao desafiar a sorte ou sem querer. */
  caiu: 'desafio' | 'sem-querer' | null;
  /** Derrubou sem querer: o próximo teste é uma falha crítica. */
  falhaCritica: boolean;
}

export const createEnergia = (): EnergiaState => ({
  numero: NUMERO_INICIAL, trocouNoTeste: null, duelo: null, azar: false, torre: [], empilhando: null, caiu: null, falhaCritica: false,
});

export function normalizeEnergia(raw: unknown): EnergiaState {
  if (typeof raw !== 'object' || raw === null) return createEnergia();
  const r = raw as Record<string, any>;
  const numero = Math.floor(Number(r.numero));
  const torre = Array.isArray(r.torre) ? FORMATOS_DA_TORRE.filter((f) => r.torre.includes(f)).sort((a, b) => r.torre.indexOf(a) - r.torre.indexOf(b)) : [];
  return {
    numero: numero >= 1 && numero <= 20 ? numero : NUMERO_INICIAL,
    trocouNoTeste: Number(r.trocouNoTeste) || null,
    duelo: DUELOS.includes(r.duelo) ? r.duelo : null,
    azar: Boolean(r.azar),
    torre,
    empilhando: torre.length && podemSair(torre).includes(r.empilhando) ? r.empilhando : null,
    caiu: torre.length && (r.caiu === 'desafio' || r.caiu === 'sem-querer') ? r.caiu : null,
    falhaCritica: Boolean(r.falhaCritica),
  };
}

// ---------- Afortunado ----------

/** O jogador diz quem levou. Empate não passa por aqui: joga-se de novo. */
export const terminarDuelo = (e: EnergiaState, resultado: 'venceu' | 'perdeu'): EnergiaState => ({ ...e, duelo: resultado, azar: resultado === 'perdeu' });

/** Toque errado: devolve o uso da cena (e quem chama devolve o PD). */
export const desfazerDuelo = (e: EnergiaState): EnergiaState => ({ ...e, duelo: null, azar: false });

/** Cena nova: dá para desafiar de novo e a torre se desmonta. O azar e a falha crítica esperam o próximo teste, seja quando for. */
export const fimDeCenaEnergia = (e: EnergiaState): EnergiaState => ({ ...e, duelo: null, torre: [], empilhando: null, caiu: null });

interface Dado<A> {
  alvo: A;
  valor: number;
  faces: number;
}

/** O maior dado fica igual ao menor. null = já são todos iguais. */
export function igualarMaior<A>(dados: Dado<A>[]): { alvo: A; valor: number } | null {
  if (!dados.length) return null;
  const maior = dados.reduce((a, b) => (b.valor > a.valor ? b : a));
  const menor = Math.min(...dados.map((d) => d.valor));
  return maior.valor === menor ? null : { alvo: maior.alvo, valor: menor };
}

// ---------- Causalidade fortuita ----------

/** Os formatos que ainda não estão na torre: repetido se rola de novo. */
export const podemSair = (torre: number[]): number[] => FORMATOS_DA_TORRE.filter((f) => !torre.includes(f));

export const porBase = (e: EnergiaState): EnergiaState => (e.torre.length ? e : { ...e, torre: [BASE_DA_TORRE], empilhando: null, caiu: null });

export const empilhar = (e: EnergiaState, faces: number): EnergiaState => ({ ...e, empilhando: faces });

export const aguentou = (e: EnergiaState): EnergiaState =>
  e.empilhando === null ? e : { ...e, torre: [...e.torre, e.empilhando], empilhando: null };

/** Caiu empilhando: a falha do teste já é crítica. Caiu sem querer: a falha crítica fica para o próximo. */
export function derrubar(e: EnergiaState): EnergiaState {
  const caiu = e.empilhando === null ? 'sem-querer' : 'desafio';
  return { ...e, caiu, falhaCritica: e.falhaCritica || caiu === 'sem-querer' };
}

/** Toque errado: a torre volta como estava. */
export const reerguer = (e: EnergiaState): EnergiaState => ({ ...e, caiu: null, falhaCritica: false });

// ---------- Golpe de sorte ----------

/** Quantos dados no valor máximo fazem o crítico. */
export const DADOS_DO_GOLPE = 2;

/** Os dados no valor máximo. Os igualados pelo Afortunado não contam. */
export const noMaximo = <A>(dados: Dado<A>[], igualados: A[] = []): A[] =>
  dados.filter((d) => d.valor === d.faces && !igualados.includes(d.alvo)).map((d) => d.alvo);

// ---------- Número da sorte ----------

/** O valor que estava no dado vira o novo número. Um dado por teste. */
export const trocarNumero = (e: EnergiaState, valorDoDado: number, teste: number): EnergiaState =>
  e.trocouNoTeste === teste ? e : { ...e, numero: valorDoDado, trocouNoTeste: teste };
