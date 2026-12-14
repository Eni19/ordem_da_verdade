// Relações: laços do personagem com outras pessoas, invocados para ganhar força diante do horror.
// Regra do autor em docs/regras/engenharia-reversa/14-relacoes.md; tabela dos graus em data/relacoes.ts.
//
// Cada relação pode ser invocada uma vez por missão, para um benefício do seu grau. Só o
// "+dado no teste ligado à pessoa" é automático: o dado fica pendente na relação e entra no
// próximo teste. Ajudar, motivar e a ação extra são anunciados na mesa (a ficha não mexe na
// ficha de ninguém). Fica na ficha no campo `relacoes` (vai para a coluna `extra` do banco).

import {
  RELACAO_GRAUS,
  RELACAO_GRAU_MAX,
  RELACAO_GRAU_MIN,
  type RelacaoEfeito,
  type RelacaoGrau,
  type RelacaoGrauInfo,
} from '@/data/relacoes';

export interface Relacao {
  id: string;
  /** Nome da pessoa. */
  nome: string;
  grau: RelacaoGrau;
  /** Já invocada nesta missão. */
  usada: boolean;
  /** Invocada para o próprio teste: faces do dado que entra no próximo teste. */
  dadoPendente?: number;
}

/** Limite do nome da pessoa, em caracteres. */
export const RELACAO_NOME_MAX = 60;

export const clampGrau = (grau: number): RelacaoGrau =>
  Math.min(RELACAO_GRAU_MAX, Math.max(RELACAO_GRAU_MIN, Math.round(grau) || RELACAO_GRAU_MIN)) as RelacaoGrau;

export const grauInfo = (grau: number): RelacaoGrauInfo => RELACAO_GRAUS[clampGrau(grau) - 1];

/** Benefícios que o grau oferece, na ordem em que aparecem para escolher. */
export function efeitosDoGrau(grau: number): RelacaoEfeito[] {
  const info = grauInfo(grau);
  const efeitos: RelacaoEfeito[] = ['teste', 'ajudar'];
  if (info.motivar) efeitos.push('motivar');
  if (info.acaoExtra) efeitos.push('acao-extra');
  return efeitos;
}

/** Relação nova, no primeiro grau e livre para invocar. Nome vazio não cria. */
export function criarRelacao(nome: string, id: string): Relacao | null {
  const limpo = nome.trim().slice(0, RELACAO_NOME_MAX);
  if (!limpo) return null;
  return { id, nome: limpo, grau: RELACAO_GRAU_MIN, usada: false };
}

const mapRelacao = (relacoes: Relacao[], id: string, update: (r: Relacao) => Relacao): Relacao[] =>
  relacoes.map((r) => (r.id === id ? update(r) : r));

export const renomearRelacao = (relacoes: Relacao[], id: string, nome: string): Relacao[] =>
  mapRelacao(relacoes, id, (r) => ({ ...r, nome: nome.slice(0, RELACAO_NOME_MAX) }));

/** Sobe ou desce o grau (entre Afinidade e Devoção). Um dado já pendente fica como foi invocado. */
export const mudarGrau = (relacoes: Relacao[], id: string, delta: number): Relacao[] =>
  mapRelacao(relacoes, id, (r) => ({ ...r, grau: clampGrau(r.grau + delta) }));

export const removerRelacao = (relacoes: Relacao[], id: string): Relacao[] => relacoes.filter((r) => r.id !== id);

/**
 * Invoca a relação para um benefício do seu grau e gasta o uso da missão.
 * `teste` deixa o dado do grau pendente para o próximo teste.
 * Devolve null se a relação não existe, já foi usada ou o grau não tem esse benefício.
 */
export function invocarRelacao(relacoes: Relacao[], id: string, efeito: RelacaoEfeito): Relacao[] | null {
  const alvo = relacoes.find((r) => r.id === id);
  if (!alvo || alvo.usada || !efeitosDoGrau(alvo.grau).includes(efeito)) return null;
  return mapRelacao(relacoes, id, (r) => ({
    ...r,
    usada: true,
    ...(efeito === 'teste' ? { dadoPendente: grauInfo(r.grau).dado } : {}),
  }));
}

const semDadoPendente = (r: Relacao): Relacao => {
  const { dadoPendente, ...resto } = r;
  return resto;
};

/** Libera a relação para invocar de novo (desistiu do dado pendente ou o mestre devolveu o uso). */
export const liberarRelacao = (relacoes: Relacao[], id: string): Relacao[] =>
  mapRelacao(relacoes, id, (r) => ({ ...semDadoPendente(r), usada: false }));

/** Nova missão: todas as relações voltam a poder ser invocadas; dado pendente que sobrou se perde. */
export const novaMissao = (relacoes: Relacao[]): Relacao[] =>
  relacoes.map((r) => ({ ...semDadoPendente(r), usada: false }));

/** Dados pendentes que entram no teste que está sendo rolado; as relações continuam usadas. */
export function tomarDadosPendentes(relacoes: Relacao[]): { dados: number[]; relacoes: Relacao[] } {
  const dados = relacoes.flatMap((r) => (r.dadoPendente ? [r.dadoPendente] : []));
  if (!dados.length) return { dados, relacoes };
  return { dados, relacoes: relacoes.map(semDadoPendente) };
}

/** Rola os dados do Motivar do grau: quanto de PD a pessoa recupera. null se o grau não motiva. */
export function rolarMotivar(
  grau: number,
  random: () => number = Math.random,
): { dados: Array<{ sides: number; value: number }>; total: number } | null {
  const lados = grauInfo(grau).motivar;
  if (!lados) return null;
  const dados = lados.map((sides) => ({ sides, value: Math.floor(random() * sides) + 1 }));
  return { dados, total: dados.reduce((sum, d) => sum + d.value, 0) };
}

/** Lista de relações ao carregar: descarta o que não é relação e corrige grau e campos. */
export function normalizeRelacoes(raw: unknown): Relacao[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((item, index): Relacao[] => {
    if (!item || typeof item !== 'object') return [];
    const r = item as Record<string, unknown>;
    if (typeof r.nome !== 'string') return [];
    const relacao: Relacao = {
      id: typeof r.id === 'string' && r.id ? r.id : `relacao-${index}`,
      nome: r.nome.slice(0, RELACAO_NOME_MAX),
      grau: clampGrau(Number(r.grau)),
      usada: r.usada === true,
    };
    const pendente = Number(r.dadoPendente);
    if (relacao.usada && Number.isInteger(pendente) && pendente > 0) relacao.dadoPendente = pendente;
    return [relacao];
  });
}
