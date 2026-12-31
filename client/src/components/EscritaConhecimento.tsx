// Escrita de Conhecimento: anéis de sinais se gravam em volta de um ponto da ilustração, trocando de
// letra até travar, e um olho se abre no meio e encara o jogador.

import * as THREE from 'three';
import EfeitoDaArte, { faixa, mistura, suave, type Efeito, type EfeitoProps, type Quadro } from '@/components/EfeitoDaArte';

const FRAGMENT = /* glsl */ `
  uniform sampler2D uSinais;
  uniform float uTinta;     // quanto da escrita já se gravou (0..1)
  uniform float uGiro;      // os anéis correm, cada um para um lado
  uniform float uAgita;     // os sinais trocam sem parar
  uniform float uSombra;    // só o que é pálido sobra no escuro
  uniform float uOlho;      // abertura do olho
  uniform float uOlhar;     // para onde a pupila aponta (0 = para você)

  const float ANEIS = 6.0;
  const float DENTRO = 0.115;
  const float PASSO = 0.062;

  // o emblema de Conhecimento: dois círculos ligados, como um oito
  float oito(vec2 p, float t) {
    float a = 0.65;
    p = mat2(cos(a), sin(a), -sin(a), cos(a)) * p;
    float d = min(length(p - vec2(0.0, 0.62 * t)), length(p + vec2(0.0, 0.62 * t))) - 0.52 * t;
    return min(d, max(abs(p.x) - 0.2 * t, abs(p.y) - 0.62 * t));
  }

  void main() {
    vec2 p = vec2((vUv.x - uCentro.x) * uAspecto, vUv.y - uCentro.y);
    float r = length(p);
    float forca = exp(-r * 3.0);
    // a ilustração se inclina para o olho
    vec3 cor = arteEm(p * (1.0 + uOlho * 0.5 * forca), normalize(p + 0.0001) * 0.012 * forca * (uAgita * 0.6 + uOlho));

    // no escuro, só os olhos e a pele pálida das criaturas continuam à vista
    float palido = smoothstep(0.5, 0.82, min(cor.r, min(cor.g, cor.b)));
    cor *= mix(1.0, 0.07 + 0.95 * palido, uSombra);

    // anéis de escrita, de dentro para fora
    float k = floor((r - DENTRO) / PASSO);
    if (k >= 0.0 && k < ANEIS) {
      float v = fract((r - DENTRO) / PASSO);
      float n = floor(6.28318 * (DENTRO + (k + 0.5) * PASSO) / (PASSO * 0.74));
      float lado = mod(k, 2.0) * 2.0 - 1.0;
      float a = fract(atan(p.x, p.y) / 6.28318 + k * 0.17);
      float escrito = clamp(uTinta * (ANEIS + 0.6) - k, 0.0, 1.0);
      // a frente da escrita avança sinal por sinal
      float ha = step(floor(a * n) / n, escrito - 0.001);
      float giro = fract(a + lado * uGiro * (0.25 + 0.06 * k));
      float casa = floor(giro * n);
      float h = hash(vec2(casa, k * 7.0 + 3.0));
      if (uAgita > 0.5 && hash(vec2(casa + uSemente, k)) > 0.45) h = hash(vec2(casa + uSemente * 3.0, k));
      // de vez em quando, no lugar de um sinal, um olho
      float qual = h < 0.13 ? 63.0 : floor(h * 62.0);
      vec2 g = vec2(fract(giro * n), v);
      g = clamp((g - 0.5) * vec2(1.05, 1.5) + 0.5, 0.02, 0.98);
      vec2 celula = vec2(mod(qual, 8.0), floor(qual / 8.0));
      float sinal = texture2D(uSinais, (celula + g) / 8.0).r;
      // a fita escura onde se escreve
      float fita = smoothstep(0.02, 0.1, v) * smoothstep(0.98, 0.9, v) * ha;
      cor = mix(cor, cor * 0.12 + vec3(0.05, 0.022, 0.0), fita * 0.86);
      float frente = smoothstep(0.1, 0.0, escrito - a) * step(escrito, 0.999);
      vec3 ouro = mix(vec3(0.98, 0.76, 0.28), vec3(1.0, 0.97, 0.85), max(frente, uAgita * 0.35));
      cor = mix(cor, ouro, sinal * ha);
    }

    // o olho
    if (uOlho > 0.001) {
      vec2 e = p + (vec2(ruido(p * 22.0 + uSemente), ruido(p * 22.0 + 9.0 + uSemente)) - 0.5) * 0.008;
      const float L = 0.235;
      float x = clamp(abs(e.x) / L, 0.0, 1.0);
      float palpebra = 0.128 * uOlho * pow(1.0 - x * x, 0.8);
      float d = palpebra - abs(e.y);
      // dobras da pálpebra em traço de nanquim
      float dobra = smoothstep(0.35, 0.0, abs(fract(d * 38.0) - 0.5)) * smoothstep(-0.085, -0.01, d) * step(d, 0.0) * step(0.35, ruido(vec2(e.x * 14.0, floor(d * 38.0) + uSemente)));
      float carne = smoothstep(-0.1, -0.02, d) * step(abs(e.x), L * 1.15);
      cor = mix(cor, vec3(0.05, 0.024, 0.005), carne * 0.92);
      cor = mix(cor, vec3(0.62, 0.45, 0.2), dobra * 0.7);
      if (d > 0.0) {
        vec2 o = e - vec2(uOlhar * 0.1, 0.0);
        float ro = length(o);
        vec3 globo = mix(vec3(0.97, 0.9, 0.7), vec3(0.42, 0.24, 0.08), smoothstep(0.06, 0.235, length(e)));
        // veias que entram pelos cantos e se afinam perto da íris
        float ang = atan(e.y * 1.6, e.x);
        float re = length(e * vec2(1.0, 1.6));
        float torto = (ruido(e * 26.0 + 5.0) - 0.5) * 0.9;
        float veia = smoothstep(0.075, 0.0, abs(ruido(vec2(ang * 5.0 + torto, re * 5.0)) - 0.5)) + 0.6 * smoothstep(0.05, 0.0, abs(ruido(vec2(ang * 13.0 + torto * 2.0, re * 9.0 + 4.0)) - 0.5));
        globo = mix(globo, vec3(0.5, 0.1, 0.02), clamp(veia, 0.0, 1.0) * smoothstep(0.085, 0.19, re) * 0.85);
        float raios = ruido(vec2(atan(o.y, o.x) * 16.0, ro * 30.0));
        vec3 iris = mix(vec3(1.0, 0.8, 0.2), vec3(0.66, 0.38, 0.02), raios * 0.7 + smoothstep(0.04, 0.082, ro) * 0.4);
        globo = mix(globo, iris, smoothstep(0.086, 0.08, ro));
        globo = mix(globo, vec3(0.09, 0.035, 0.0), smoothstep(0.009, 0.004, abs(ro - 0.084)));
        globo = mix(globo, vec3(0.07, 0.025, 0.0), smoothstep(0.004, 0.0, oito(o, 0.034)));
        // sombra da pálpebra de cima
        globo *= mix(0.3, 1.0, smoothstep(0.0, 0.045, palpebra - e.y));
        cor = globo * smoothstep(0.0, 0.008, d);
      }
    }

    gl_FragColor = vec4(cor, 1.0);
  }
`;

/** 8 × 8 sinais riscados à mão; o último é um olho. Sem `fundo`, a folha é transparente. */
function desenharSinais(cor: string, fundo?: string) {
  const tela = document.createElement('canvas');
  const casa = 64;
  tela.width = tela.height = casa * 8;
  const ctx = tela.getContext('2d')!;
  if (fundo) {
    ctx.fillStyle = fundo;
    ctx.fillRect(0, 0, tela.width, tela.height);
  }
  ctx.strokeStyle = ctx.fillStyle = cor;
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.lineWidth = 6.5;
  let semente = 7;
  const sorte = (n: number) => {
    semente = (semente * 16807) % 2147483647;
    return semente % n;
  };
  for (let i = 0; i < 64; i++) {
    ctx.save();
    // o shader conta as linhas de baixo para cima
    ctx.translate((i % 8) * casa, (7 - Math.floor(i / 8)) * casa);
    ctx.beginPath();
    if (i === 63) {
      ctx.moveTo(6, 32);
      ctx.quadraticCurveTo(32, 6, 58, 32);
      ctx.quadraticCurveTo(32, 58, 6, 32);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(32, 32, 8, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const ponto = () => [16 + sorte(3) * 16, 11 + sorte(4) * 14] as const;
      // uma haste e dois ou três braços
      const x = 16 + sorte(3) * 16;
      ctx.moveTo(x, 10);
      ctx.lineTo(x, 54);
      let [px, py] = ponto();
      ctx.moveTo(px, py);
      for (let b = 0; b < 2 + sorte(2); b++) {
        [px, py] = ponto();
        ctx.lineTo(px, py);
      }
      ctx.stroke();
      if (sorte(3) === 0) {
        [px, py] = ponto();
        ctx.beginPath();
        ctx.arc(px, py, 8, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.restore();
  }
  return tela;
}
let sinais: THREE.CanvasTexture | null = null;
export function texturaDeSinais() {
  if (!sinais) {
    sinais = new THREE.CanvasTexture(desenharSinais('#fff', '#000'));
    sinais.anisotropy = 4;
  }
  return sinais;
}
let folha: string | null = null;
/** Os mesmos sinais como imagem, para o texto da carta (OlhoResponde). */
export const sinaisParaLetras = () => (folha ??= desenharSinais('#ffd873').toDataURL());

const CHOQUE_MS = 2500;
/** Quando o olho termina de se fechar: é a hora de os dados saírem dele. */
export const OLHO_FECHOU_MS = 1850;

/** A escrita corre no escuro, o olho se abre de estalo, procura, encara e se fecha. */
function choque(ms: number, de: number, para: number): Quadro {
  const t = ms / 1000;
  const solta = suave(faixa(t, 1.85, 2.5));
  // a pupila anda aos saltos, como um olho de verdade
  const olhar = t < 1.02 ? -0.9 : t < 1.2 ? 0.75 : 0;
  return {
    tinta: t < 1.85 ? mistura(de, 1, 1 - Math.pow(1 - faixa(t, 0, 0.85), 2)) : mistura(1, para, solta),
    giro: 1.1 * (1 - Math.pow(1 - faixa(t, 0, 1.5), 3)),
    agita: t < 0.95 ? 1 : 0,
    sombra: 0.94 * suave(faixa(t, 0, 0.35)) * (1 - solta),
    olho: Math.pow(faixa(t, 0.78, 0.9), 0.6) * (1 - Math.pow(faixa(t, 1.72, 1.85), 2)),
    olhar,
  };
}

const PASSO_MS = 640;
/** Uma rodada: os anéis destravam, correm uma casa e travam. */
const passo = (ms: number, de: number, para: number): Quadro => {
  const t = ms / PASSO_MS;
  return {
    tinta: mistura(de, para, faixa(t, 0.25, 0.8)),
    giro: 0.16 * (1 - Math.pow(1 - faixa(t, 0.15, 0.6), 3)) - 0.16 * faixa(t, 0, 0.001),
    agita: t < 0.6 ? 1 : 0,
    sombra: 0.6 * Math.sin(Math.PI * t),
    olho: 0,
    olhar: 0,
  };
};

const EFEITO: Efeito = {
  fragment: FRAGMENT,
  uniforms: () => ({ uSinais: { value: texturaDeSinais() } }),
  repouso: (tinta) => ({ tinta, giro: 0, agita: 0, sombra: 0, olho: 0, olhar: 0 }),
  choque,
  choqueMs: CHOQUE_MS,
  passo,
  passoMs: PASSO_MS,
  intervalo: 33,
};
/** De olhos fechados (Visão do oculto): a carta fica no escuro. */
const EFEITO_NO_ESCURO: Efeito = { ...EFEITO, repouso: (tinta) => ({ ...EFEITO.repouso(tinta), sombra: tinta > 0 ? 0.9 : 0 }) };

export default function EscritaConhecimento({ noEscuro = false, ...props }: EfeitoProps & { noEscuro?: boolean }) {
  return <EfeitoDaArte {...props} efeito={noEscuro ? EFEITO_NO_ESCURO : EFEITO} />;
}
