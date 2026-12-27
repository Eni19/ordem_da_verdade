// Riqueza (regra trazida pelo autor em 2026-12-26, docs/regras/engenharia-reversa/06-equipamento-e-riqueza.md):
// as sete categorias, os espaços de compra de cada uma e o que cada preço significa.
// Os itens do catálogo não têm preço: o jogador preenche o de cada item.

/** Preço de um item: 0 = nulo (não ocupa espaço), 1–6 = I a VI. */
export type Preco = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export interface CategoriaRiqueza {
  nivel: number;
  nome: string;
  descricao: string;
  /** Espaços de compra dos preços I a VI, nesta ordem. Infinity = sem limite. */
  espacos: [number, number, number, number, number, number];
}

export const CATEGORIA_INICIAL = 2;

export const CATEGORIAS_RIQUEZA: CategoriaRiqueza[] = [
  { nivel: 1, nome: 'Pé-rapado', descricao: 'Vive na pobreza: comida, roupas simples e nada além disso. Anda a pé.', espacos: [2, 0, 0, 0, 0, 0] },
  { nivel: 2, nome: 'Humilde', descricao: 'Pouco dinheiro, mas com esforço faz algumas compras especiais. Anda de transporte coletivo.', espacos: [4, 2, 0, 0, 0, 0] },
  { nivel: 3, nome: 'Classe média', descricao: 'Renda estável, vive sem sufoco. Pede carro por aplicativo.', espacos: [6, 3, 1, 0, 0, 0] },
  { nivel: 4, nome: 'Confortável', descricao: 'Carreira consolidada e alguns gastos supérfluos. Tem veículo próprio.', espacos: [8, 3, 2, 1, 0, 0] },
  { nivel: 5, nome: 'Abastado', descricao: 'Muito patrimônio acumulado. Carro de luxo, talvez com motorista.', espacos: [10, 3, 3, 2, 1, 0] },
  { nivel: 6, nome: 'Rico', descricao: 'Fortuna extraordinária: tem o que quer. Limusine, helicóptero ou jatinho.', espacos: [Infinity, 3, 3, 3, 2, 1] },
  { nivel: 7, nome: 'Magnata', descricao: 'Privilégios com que ninguém sonha. Não vai até os outros: eles é que vêm.', espacos: [Infinity, 3, 3, 3, 3, 2] },
];

export const PRECOS: Array<{ valor: Preco; rotulo: string; nome: string; guia: string }> = [
  { valor: 0, rotulo: '0', nome: 'Nulo', guia: 'Gastos do dia a dia, sem limite: um pão na padaria, um carro por aplicativo de vez em quando.' },
  { valor: 1, rotulo: 'I', nome: 'Acessível', guia: 'Itens baratos: roupa comum, restaurante, viagem de ônibus, hotel simples.' },
  { valor: 2, rotulo: 'II', nome: 'Elevado', guia: 'Itens caros: roupa de qualidade, celular, viagem de avião.' },
  { valor: 3, rotulo: 'III', nome: 'Luxo', guia: 'Itens muito caros: roupa de grife, celular de última geração, primeira classe, hotel 5 estrelas.' },
  { valor: 4, rotulo: 'IV', nome: 'Prestígio', guia: 'Exige planejamento: carro, arma de padrão militar.' },
  { valor: 5, rotulo: 'V', nome: 'Ultraexclusivo', guia: 'Só para clientes selecionados: carro de edição limitada, joia assinada.' },
  { valor: 6, rotulo: 'VI', nome: 'Inestimável', guia: 'Vale mais que qualquer cifra: relíquia histórica, protótipo experimental.' },
];
