// Riqueza e espaços de compra: funções puras, sem React. Tabelas em data/riqueza.ts.
// É um guia: a ficha conta os espaços e avisa quando passam, mas não impede nada.
import { CATEGORIAS_RIQUEZA, CATEGORIA_INICIAL, type CategoriaRiqueza, type Preco } from '@/data/riqueza';

/** Categoria ao carregar: 1 a 7; ausente ou inválida vira a inicial (Humilde). */
export function normalizeRiqueza(raw: unknown): number {
  return CATEGORIAS_RIQUEZA.some((c) => c.nivel === raw) ? (raw as number) : CATEGORIA_INICIAL;
}

export function getCategoria(nivel: number): CategoriaRiqueza {
  return CATEGORIAS_RIQUEZA.find((c) => c.nivel === normalizeRiqueza(nivel))!;
}

export interface UsoDosEspacos {
  /** Espaços ocupados dos preços I a VI. */
  ocupados: number[];
  /** Quantos itens de cada preço (I a VI) ficaram sem espaço. */
  semEspaco: number[];
}

/**
 * Distribui os itens pelos espaços. Um espaço aceita item de preço igual ou menor, então cada
 * item vai para o menor espaço livre que serve, começando pelos mais caros (assim cabe o
 * máximo de itens). Preço nulo ou não preenchido não ocupa espaço.
 */
export function distribuirEspacos(nivel: number, precos: Array<Preco | undefined>): UsoDosEspacos {
  const { espacos } = getCategoria(nivel);
  const ocupados = espacos.map(() => 0);
  const semEspaco = espacos.map(() => 0);
  const pagos = precos.filter((p): p is Preco => !!p).sort((a, b) => b - a);
  for (const preco of pagos) {
    const livre = espacos.findIndex((total, i) => i >= preco - 1 && ocupados[i] < total);
    if (livre === -1) semEspaco[preco - 1]++;
    else ocupados[livre]++;
  }
  return { ocupados, semEspaco };
}
