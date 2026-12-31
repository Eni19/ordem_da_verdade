// Fim do jokenpô (Afortunado): um raio parte a carta em duas, a sua metade e a dele. Quem vence
// empurra o raio até tomar a carta inteira.

import EfeitoDaArte, { faixa, mistura, suave, type Efeito, type EfeitoProps, type Quadro } from '@/components/EfeitoDaArte';

/** `tinta` diz o estado: 0 = fechada, 1 = partida, 2 = você tomou a carta, 3 = ele tomou. */
export const DUELO = { fechado: 0, partido: 1, eu: 2, ele: 3 } as const;
/** Quando o raio chega ao canto e a carta é de um só. */
export const TOMOU_MS = 430;

const FRAGMENT = /* glsl */ `
  uniform float uTinta;
  uniform float uDivide;    // força do raio que separa as metades
  uniform float uLinha;     // onde ele está: 0 = no meio, + = para baixo (a sua metade cresce)
  uniform float uTreme;
  uniform float uClarao;

  float quina(float x, float s) {
    float i = floor(x);
    return mix(hash(vec2(i, s)), hash(vec2(i + 1.0, s)), fract(x)) - 0.5;
  }
  float zigue(float x, float s, float largo) {
    return quina(x * 7.0, s) * 0.13 * largo + quina(x * 21.0, s + 3.0) * 0.045 * largo + quina(x * 52.0, s + 5.0) * 0.016;
  }

  void main() {
    vec2 p = vec2((vUv.x - uCentro.x) * uAspecto, vUv.y - uCentro.y);
    p += uTreme * 0.03 * vec2(sin(uSemente * 9.0), cos(uSemente * 7.0));
    // a diagonal sobe para a direita; "s" é a distância a ela, positiva na sua metade
    const vec2 N = vec2(-0.5, 0.866);
    float ao = dot(p, vec2(0.866, 0.5));
    float largo = 0.55 + 0.9 * uTreme;
    float s = dot(p, N) + uLinha + zigue(ao, 2.0, 1.0);
    float meu = step(0.0, s);

    // as metades se afastam do corte
    vec2 q = p - N * sign(s) * 0.035 * min(1.0, uDivide) * exp(-abs(s) * 5.0);
    vec3 cor = arteEm(q, vec2(0.012 * uTreme, 0.0));

    // a metade dele é a mesma imagem amaldiçoada: vermelha, com as luzes viradas em sombra
    float l = dot(cor, vec3(0.4, 0.35, 0.25));
    float vira = mix(l, 1.0 - l, 0.72);
    float risco = 0.86 + 0.14 * step(0.5, fract((p.x + p.y) * 62.0));
    vec3 dele = mix(vec3(0.05, 0.0, 0.02), vec3(0.98, 0.07, 0.24), smoothstep(0.18, 0.78, vira)) * risco;
    dele = mix(dele, vec3(1.0, 0.72, 0.7), smoothstep(0.8, 0.95, vira));
    cor = mix(dele, cor * 1.08, meu);

    // o raio: um tronco que muda de desenho sem parar e dois fios soltos em volta
    if (uDivide > 0.0) {
      float t0 = abs(s + zigue(ao, uSemente, largo) * 0.35);
      float t1 = abs(s + zigue(ao, uSemente + 20.0, largo * 1.5) * 0.8);
      float t2 = abs(s + zigue(ao, uSemente + 40.0, largo * 1.9));
      float grosso = 0.011 * uDivide * (0.7 + 0.6 * hash(vec2(floor(ao * 30.0), uSemente)));
      float fio = smoothstep(grosso, grosso * 0.5, t0);
      fio = max(fio, 0.9 * smoothstep(0.0045, 0.0015, t1 * 0.6) * min(1.0, uDivide));
      fio = max(fio, 0.8 * smoothstep(0.004, 0.0012, t2 * 0.6) * min(1.0, uDivide));
      float halo = exp(-t0 * (22.0 / uDivide)) + 0.35 * exp(-min(t1, t2) * 60.0);
      cor = mix(cor, vec3(0.05, 0.0, 0.1), 0.6 * exp(-t0 * 16.0));
      cor += mix(vec3(1.0, 0.12, 0.4), vec3(0.62, 0.2, 1.0), smoothstep(-0.05, 0.05, s)) * halo * 0.95;
      cor = mix(cor, vec3(1.0, 0.97, 1.0), fio);
    }
    cor = mix(cor, mix(vec3(0.25, 0.0, 0.3), vec3(1.0, 0.94, 1.0), smoothstep(0.1, 0.5, l + 0.25)), uClarao);
    gl_FragColor = vec4(cor, 1.0);
  }
`;

/** Longe o bastante para a linha sair da carta. */
const FORA = 0.95;

const repouso = (tinta: number): Quadro => ({
  tinta,
  divide: tinta === DUELO.partido ? 1 : 0,
  linha: tinta === DUELO.eu ? FORA : tinta === DUELO.ele ? -FORA : 0,
  treme: 0,
  clarao: 0,
});

const CHOQUE_MS = 1000;
/** O raio resiste, cede e varre a metade de quem perdeu. */
function choque(ms: number, _de: number, para: number): Quadro {
  const t = ms / 1000;
  const fim = TOMOU_MS / 1000;
  const lado = para === DUELO.ele ? -1 : 1;
  // recua um pouco para o lado errado antes de varrer
  const linha = t < 0.16 ? -0.07 * faixa(t, 0, 0.1) : mistura(-0.07, FORA, faixa(t, 0.16, fim) ** 2.2);
  return {
    tinta: para,
    divide: t < fim ? 1.2 + 1.3 * faixa(t, 0, 0.3) : 0,
    linha: lado * linha,
    treme: t < fim ? 0.5 + 0.5 * faixa(t, 0, fim) : 1 - faixa(t, fim, 0.85),
    clarao: t >= fim && t < fim + 0.07 ? 1 : 0,
  };
}

const PASSO_MS = 300;
/** A carta se parte (ou se fecha). */
const passo = (ms: number, de: number, para: number): Quadro => {
  const t = suave(faixa(ms, 0, PASSO_MS));
  if (para === DUELO.partido) return { ...repouso(para), divide: mistura(2.6, 1, t), treme: 1 - t, clarao: ms < 60 ? 0.7 : 0 };
  return { ...repouso(t < 0.5 ? de : para), treme: 0.5 * (1 - t) };
};

const EFEITO: Efeito = { fragment: FRAGMENT, repouso, choque, choqueMs: CHOQUE_MS, passo, passoMs: PASSO_MS, intervalo: 33 };

export default function DueloEnergia(props: EfeitoProps) {
  return <EfeitoDaArte {...props} efeito={EFEITO} />;
}
