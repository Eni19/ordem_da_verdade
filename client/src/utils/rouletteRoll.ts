// Ritmo da rolagem do teste, no jeito de roleta e caça-níquel: os números começam trocando
// rápido e cada troca demora um pouco mais que a anterior (a bola perdendo força). Nas últimas
// trocas o dado passa raspando pelos vizinhos do resultado, e a última fica pendurada um
// instante antes de cair no número certo: é aí que mora a tensão de ver o resultado.
// Tempos em milissegundos de tempo real.

export interface RouletteOptions {
  /** Intervalo da primeira troca. */
  first: number;
  /** Quanto cada intervalo cresce em relação ao anterior (1,2 = 20%). */
  growth: number;
  /** Intervalo a partir do qual para de desacelerar e vem a espera final. */
  slowest: number;
  /** Espera da última troca antes de mostrar o resultado (a "bola pendurada"). */
  hang: number;
}

export const ROULETTE: RouletteOptions = { first: 35, growth: 1.2, slowest: 420, hang: 650 };

/**
 * Teste com um resultado de cada vez: o primeiro dado (atributo) freia rápido e trava em
 * ~0,75s; o segundo (perícia) segue girando, freia mais devagar e fica pendurado um instante
 * antes de travar em ~1,6s.
 */
export const FIRST_DIE: RouletteOptions = { first: 35, growth: 1.3, slowest: 200, hang: 150 };
export const SECOND_DIE: RouletteOptions = { first: 30, growth: 1.25, slowest: 320, hang: 320 };

/**
 * Momentos (desde o início) de cada troca de número. O último é quando o resultado aparece;
 * a distância até o penúltimo é a espera final (hang).
 */
export function rouletteSchedule(opts: RouletteOptions = ROULETTE): number[] {
  const times: number[] = [];
  let t = 0;
  let gap = opts.first;
  while (gap < opts.slowest) {
    t += gap;
    times.push(Math.round(t));
    gap *= opts.growth;
  }
  times.push(Math.round(t + opts.hang));
  return times;
}

/**
 * Número mostrado na troca i de n (a última, n-1, é o resultado). Nas três trocas antes do
 * fim mostra vizinhos do resultado (passando raspando), nunca o próprio resultado antes da hora.
 */
export function rouletteFace(final: number, sides: number, i: number, n: number, rand: () => number = Math.random): number {
  if (i >= n - 1) return final;
  if (sides <= 1) return 1;
  const left = n - 1 - i; // trocas que faltam
  if (left > 3) {
    const v = Math.floor(rand() * (sides - 1)) + 1; // qualquer face menos o resultado
    return v >= final ? v + 1 : v;
  }
  const step = left === 1 ? 1 : left === 2 ? 2 : 1;
  const sign = rand() < 0.5 ? -1 : 1;
  const a = final + sign * step;
  if (a >= 1 && a <= sides) return a;
  const b = final - sign * step;
  if (b >= 1 && b <= sides) return b;
  return final === 1 ? 2 : final - 1;
}
