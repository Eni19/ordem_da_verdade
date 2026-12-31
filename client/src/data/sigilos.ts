// Sigilo de cada poder paranormal, em traço (100 × 100, formato de `path` do SVG). A carta usa o sigilo
// na arte gerada enquanto não houver ilustração em data/skillArt.ts.

export interface Sigilo {
  traco: string;
  /** Pontos cheios: [x, y, raio]. */
  pontos?: Array<[number, number, number]>;
}

const c = (x: number, y: number, r: number) => `M${x - r} ${y} a${r} ${r} 0 1 0 ${2 * r} 0 a${r} ${r} 0 1 0 ${-2 * r} 0 `;

export const SIGILOS: Record<string, Sigilo> = {
  // círculo, triângulo e olho: o próprio desenho dos rituais
  'geral.ritual': { traco: `${c(50, 50, 40)}M50 12 L83 69 H17 Z ${c(50, 51, 12)}`, pontos: [[50, 51, 4]] },
  // lâmina que termina em gota
  'sangue.arma': { traco: 'M50 6 L62 30 L55 62 H45 L38 30 Z M28 62 H72 M50 62 V74 M50 76 C42 86 44 95 50 95 C56 95 58 86 50 76' },
  // bolhas subindo da linha
  'sangue.fervente': {
    traco: `M8 72 Q22 60 36 72 T64 72 T92 72 M16 88 Q30 77 44 88 T72 88 ${c(34, 46, 11)}${c(62, 32, 15)}${c(42, 16, 6)}`,
    pontos: [[72, 56, 4]],
  },
  // três gotas em volta de um ponto
  'sangue.vivo': {
    traco: 'M50 6 C36 24 38 38 50 38 C62 38 64 24 50 6 M14 82 C20 58 32 54 39 64 C46 74 36 84 14 82 M86 82 C80 58 68 54 61 64 C54 74 64 84 86 82',
    pontos: [[50, 56, 5]],
  },
  // olho de fenda com marcas de garra
  'sangue.presa': { traco: 'M6 42 Q50 4 94 42 Q50 80 6 42 Z M50 22 Q60 42 50 62 Q40 42 50 22 Z M30 76 L22 96 M50 78 L44 98 M70 76 L64 96' },
  // ampulheta quase vazia
  'morte.escapar': {
    traco: 'M22 8 H78 M22 92 H78 M28 8 C28 36 46 42 50 50 C54 42 72 36 72 8 M28 92 C28 64 46 58 50 50 C54 58 72 64 72 92 M36 84 Q50 68 64 84',
    pontos: [[50, 62, 3]],
  },
  // espiral que se abre a partir do ponto
  'morte.potencial': {
    traco: 'M50 40 A12 12 0 0 1 50 64 A19 19 0 0 1 50 26 A27 27 0 0 1 50 80 A36 36 0 0 1 50 8 A44 44 0 0 1 93 60 M93 60 L82 52 M93 60 L98 47',
    pontos: [[50, 52, 5]],
  },
  // relógio partido por um raio
  'morte.surto': { traco: 'M58 11 A40 40 0 1 1 30 15 M50 2 L40 48 H60 L46 82 M10 50 H18 M82 50 H90 M50 90 V96' },
  // círculos que se arrastam
  'morte.dilatacao': {
    traco: `${c(28, 50, 20)}M44 26 A28 28 0 0 1 44 74 M58 18 A38 38 0 0 1 58 82 M72 10 A50 50 0 0 1 72 90 M28 38 V50 H38`,
  },
  // olho com três raios à frente
  'conhecimento.precognicao': {
    traco: `M8 62 Q50 26 92 62 Q50 96 8 62 Z ${c(50, 62, 12)}M50 32 V6 M26 38 L14 16 M74 38 L86 16`,
    pontos: [[50, 62, 4]],
  },
  // pálpebra fechada
  'conhecimento.visao': {
    traco: `M8 40 Q50 80 92 40 M20 54 L10 70 M37 63 L31 82 M63 63 L69 82 M80 54 L90 70 M50 66 V88 ${c(50, 24, 9)}`,
  },
  // dois círculos que se cruzam
  'conhecimento.sensitivo': { traco: `${c(35, 50, 27)}${c(65, 50, 27)}M50 6 V18 M50 82 V94`, pontos: [[50, 50, 5]] },
  // seis pontos em volta de uma boca aberta
  'conhecimento.expansao': {
    traco: `${c(50, 50, 15)}M50 6 L88 28 V72 L50 94 L12 72 V28 Z`,
    pontos: [[50, 6, 6], [88, 28, 6], [88, 72, 6], [50, 94, 6], [12, 72, 6], [12, 28, 6]],
  },
  // pedra, papel e tesoura
  'energia.afortunado': { traco: `${c(50, 22, 14)}M12 62 H38 V92 H12 Z M64 62 L90 92 M90 62 L64 92 M30 40 L26 50 M70 40 L74 50 M47 78 H55` },
  // dois dados no máximo
  'energia.sorte': {
    traco: 'M36 6 L64 30 L38 58 L10 34 Z M64 42 L92 66 L64 94 L38 70 Z M74 12 L84 24 M88 6 V18',
    pontos: [[37, 32, 5], [65, 68, 5]],
  },
  // torre torta de dados
  'energia.causalidade': { traco: 'M30 72 H66 V96 H30 Z M36 48 H70 L60 72 H28 Z M58 22 L74 48 H40 Z M58 4 L68 12 L60 22 L49 14 Z M10 96 H90' },
  // o sete
  'energia.numero': { traco: `${c(50, 50, 42)}M30 28 H70 L44 76 M40 52 H64` },
};
