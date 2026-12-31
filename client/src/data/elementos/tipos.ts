// Formato dos poderes paranormais (habilidades de elemento, regra do autor).

export type ElementoId = 'sangue' | 'morte' | 'conhecimento' | 'energia';
export type GrupoPoder = 'geral' | ElementoId;

/** O texto da regra em pedaços, para cada tela montar do seu jeito. */
export type BlocoTexto =
  | string
  | { itens: Array<{ nome: string; texto: string }> }
  | { tabela: { colunas: string[]; linhas: string[][] } };

export interface PoderParanormal {
  /** Fica salvo na ficha (`nex.poderes[].id`): não renomeie, mesmo que o nome mude. */
  id: string;
  grupo: GrupoPoder;
  nome: string;
  texto: BlocoTexto[];
  /** Só vale para quem tem afinidade com o elemento (a partir de 50% de NEX). */
  afinidade?: string;
  /** Custo fixo de cada uso. Os que variam ficam só no texto. */
  custo?: { recurso: 'pv' | 'pd'; valor: number };
  /** Quantas vezes dá para usar sem afinidade. */
  limite?: 'rodada' | 'cena' | 'interludio';
  /** Pode ser aprendido mais de uma vez. */
  repetivel?: boolean;
}
