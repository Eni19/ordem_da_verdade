// Mecânica das habilidades de Conhecimento (texto em data/elementos/conhecimento.ts; regra do autor em
// docs/regras/engenharia-reversa/10-habilidades-de-elemento.md). A Afinidade ainda não existe na ficha.
//
// Na ficha: campo `conhecimento` (vai para `extra`). Ter ou não cada poder vem de `nex.poderes`.

import { PODERES_CONHECIMENTO } from '@/data/elementos/conhecimento';
import type { PericiaDefinition } from '@/data/pericias';

type AttributeKey = PericiaDefinition['attribute'];

export const CUSTO_PREVER = 1;
export const CUSTO_SENSITIVO = 2;
/** Dado que os olhos fechados somam em Percepção. */
export const DADO_DA_VISAO = 8;
export const DADOS_DA_PERGUNTA = 4;
const ATRIBUTOS: AttributeKey[] = ['físico', 'mental', 'emoção'];
const DADOS = [4, 6, 8, 10, 12, 20];

/** Precognição: o dado de atributo já visto, que o próximo teste com ele vai usar. */
export interface Visto {
  atributo: AttributeKey;
  faces: number;
  valor: number;
}

export interface ConhecimentoState {
  visto: Visto | null;
  /** Precognição: já previu nesta rodada. */
  previu: boolean;
  /** Visão do oculto: o jogador está de olhos fechados. */
  olhosFechados: boolean;
  /** Expansão de conhecimento: o que saiu nos dados da última pergunta. */
  resposta: number[] | null;
}

export const createConhecimento = (): ConhecimentoState => ({ visto: null, previu: false, olhosFechados: false, resposta: null });

const naFaixa = (v: unknown, max: number) => Math.max(1, Math.min(max, Math.floor(Number(v) || 1)));

export function normalizeConhecimento(raw: unknown): ConhecimentoState {
  if (typeof raw !== 'object' || raw === null) return createConhecimento();
  const r = raw as Record<string, any>;
  const faces = Number(r.visto?.faces);
  // `pergunta.dados`: formato de quando a pergunta era escrita na carta
  const lidos = r.resposta ?? r.pergunta?.dados;
  const dados = Array.isArray(lidos) ? lidos.map((d: unknown) => naFaixa(d, 6)).slice(0, DADOS_DA_PERGUNTA) : [];
  return {
    visto: ATRIBUTOS.includes(r.visto?.atributo) && DADOS.includes(faces)
      ? { atributo: r.visto.atributo, faces, valor: naFaixa(r.visto.valor, faces) }
      : null,
    previu: Boolean(r.previu),
    olhosFechados: Boolean(r.olhosFechados),
    resposta: dados.length ? dados : null,
  };
}

/** Passou uma rodada: o que foi visto e não usado se perde, e dá para prever de novo. */
export const passarRodadaConhecimento = (c: ConhecimentoState): ConhecimentoState => ({ ...c, visto: null, previu: false });

/** A cena acabou: o jogador abre os olhos. A resposta do Outro Lado fica até a próxima pergunta. */
export const fimDeCenaConhecimento = (c: ConhecimentoState): ConhecimentoState => ({ ...createConhecimento(), resposta: c.resposta });

// ---------- Precognição ----------

export const prever = (c: ConhecimentoState, visto: Visto): ConhecimentoState => (c.previu ? c : { ...c, visto, previu: true });

/** O dado de atributo de um teste: o que já foi visto, se for o mesmo atributo, ou o normal da ficha. */
export function dadoDeAtributo(c: ConhecimentoState, atributo: AttributeKey, faces: number): { attributeValue: number; previsto?: number } {
  const { visto } = c;
  return visto?.atributo === atributo ? { attributeValue: visto.faces, previsto: visto.valor } : { attributeValue: faces };
}

// ---------- Expansão de conhecimento ----------

/** O sentido de cada número, tirado da tabela do texto da regra. */
const SENTIDOS = new Map<number, string>(
  PODERES_CONHECIMENTO.flatMap((p) => p.texto).flatMap((b) =>
    typeof b === 'object' && 'tabela' in b ? b.tabela.linhas.map(([n, s]): [number, string] => [Number(n), s]) : [],
  ),
);

export interface Resposta {
  numero: number;
  vezes: number;
  sentido: string;
}

/** Os números que se repetiram, do sentido mais forte para o mais fraco. */
export const respostas = (dados: number[]): Resposta[] =>
  [6, 5, 4, 3, 2, 1]
    .map((numero) => ({ numero, vezes: dados.filter((d) => d === numero).length, sentido: SENTIDOS.get(numero) ?? '' }))
    .filter((r) => r.vezes > 1);

/** Três ou mais iguais: o Outro Lado também pergunta, e a resposta tem de ser verdade. */
export const outroLadoPergunta = (dados: number[]): boolean => respostas(dados).some((r) => r.vezes >= 3);
