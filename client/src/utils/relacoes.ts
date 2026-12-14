// Relações: laços do personagem com outras pessoas, invocados para ganhar força diante do horror.
// Regra do autor em docs/regras/engenharia-reversa/14-relacoes.md; tabela dos graus em data/relacoes.ts.
//
// Invocar dá um benefício do grau. A ficha não conta usos (decisão do autor, 2026-12-14: o limite
// de uma vez por missão fica com a mesa). Só o "+dado no teste ligado à pessoa" é automático: o
// dado fica pendente na relação e entra no próximo teste. Ajudar, motivar e a ação extra são
// anunciados na mesa (a ficha não mexe na ficha de ninguém). Fica na ficha no campo `relacoes`
// (vai para a coluna `extra` do banco).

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
  /** Invocada para o próprio teste: faces do dado que entra no próximo teste. */
  dadoPendente?: number;
}

/** Limite do nome da pessoa, em caracteres. */
export const RELACAO_NOME_MAX = 60;
/** Quantos laços a ficha guarda: cabem na aba das perícias (duas colunas de 6) sem rolar. */
export const RELACAO_LIMITE = 12;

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

/** O que o grau dá, numa linha: "+d12 · motivar d6+d6 · ação extra". */
export function resumoDoGrau(grau: number): string {
  const info = grauInfo(grau);
  const partes = [`+d${info.dado}`];
  if (info.motivar) partes.push(`motivar ${info.motivar.map((d) => `d${d}`).join('+')}`);
  if (info.acaoExtra) partes.push('ação extra');
  return partes.join(' · ');
}

/** Relação nova, no primeiro grau. Nome vazio não cria. */
export function criarRelacao(nome: string, id: string): Relacao | null {
  const limpo = nome.trim().slice(0, RELACAO_NOME_MAX);
  if (!limpo) return null;
  return { id, nome: limpo, grau: RELACAO_GRAU_MIN };
}

/** Acrescenta um laço no fim da lista; null se o nome for vazio ou a lista já estiver no limite. */
export function adicionarRelacao(relacoes: Relacao[], nome: string, id: string): Relacao[] | null {
  if (relacoes.length >= RELACAO_LIMITE) return null;
  const nova = criarRelacao(nome, id);
  return nova ? [...relacoes, nova] : null;
}

const mapRelacao = (relacoes: Relacao[], id: string, update: (r: Relacao) => Relacao): Relacao[] =>
  relacoes.map((r) => (r.id === id ? update(r) : r));

export const renomearRelacao = (relacoes: Relacao[], id: string, nome: string): Relacao[] =>
  mapRelacao(relacoes, id, (r) => ({ ...r, nome: nome.slice(0, RELACAO_NOME_MAX) }));

/** Põe o laço no grau do slot tocado (entre Afinidade e Devoção). Um dado já pendente fica como foi invocado. */
export const definirGrau = (relacoes: Relacao[], id: string, grau: number): Relacao[] =>
  mapRelacao(relacoes, id, (r) => ({ ...r, grau: clampGrau(grau) }));

export const removerRelacao = (relacoes: Relacao[], id: string): Relacao[] => relacoes.filter((r) => r.id !== id);

/**
 * Invoca a relação para um benefício do seu grau.
 * `teste` deixa o dado do grau pendente para o próximo teste (um só: invocar de novo troca o dado);
 * os outros benefícios não mudam a ficha (são anunciados na mesa).
 * Devolve null se a relação não existe ou o grau não tem esse benefício.
 */
export function invocarRelacao(relacoes: Relacao[], id: string, efeito: RelacaoEfeito): Relacao[] | null {
  const alvo = relacoes.find((r) => r.id === id);
  if (!alvo || !efeitosDoGrau(alvo.grau).includes(efeito)) return null;
  if (efeito !== 'teste') return relacoes;
  return mapRelacao(relacoes, id, (r) => ({ ...r, dadoPendente: grauInfo(r.grau).dado }));
}

const semDadoPendente = (r: Relacao): Relacao => {
  const { dadoPendente, ...resto } = r;
  return resto;
};

/** Desiste do dado pendente antes de rolar. */
export const desistirDoDado = (relacoes: Relacao[], id: string): Relacao[] => mapRelacao(relacoes, id, semDadoPendente);

/** Dados pendentes que entram no teste que está sendo rolado (e saem das relações). */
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

/** Lista de relações ao carregar: descarta o que não é relação e corrige grau e campos (`usada`, da primeira versão, sai). */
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
    };
    const pendente = Number(r.dadoPendente);
    if (Number.isInteger(pendente) && pendente > 0) relacao.dadoPendente = pendente;
    return [relacao];
  });
}
