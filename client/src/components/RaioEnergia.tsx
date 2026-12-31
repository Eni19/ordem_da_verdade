// Raio de Energia: a carta fica sem luz e os traços da ilustração viram fios elétricos. O raio cai três
// vezes no mesmo lugar, cada vez mais forte; na última, a imagem derrete como metal quente antes de voltar.

import EfeitoDaArte, { faixa, mistura, type Efeito, type EfeitoProps, type Quadro } from '@/components/EfeitoDaArte';

const FRAGMENT = /* glsl */ `
  uniform float uTinta;     // descargas que ficam correndo pela ilustração (0..1)
  uniform float uApagao;    // a luz da carta acaba
  uniform float uFios;      // os traços da arte conduzem
  uniform float uCorrente;  // por onde a corrente passa nos fios
  uniform float uRaio;      // força do raio que desce
  uniform float uQual;      // qual das três quedas (cada uma tem outro desenho)
  uniform float uOnda;      // raio da onda do impacto
  uniform float uDerrete;   // a imagem escorre
  uniform float uClarao;    // o estalo de luz

  // ruído de quinas vivas: o raio dobra, não ondula
  float quina(float x, float s) {
    float i = floor(x);
    return mix(hash(vec2(i, s)), hash(vec2(i + 1.0, s)), fract(x)) - 0.5;
  }

  // descarga que sai da origem na direção "ang"; x = distância ao tronco, y = ao galho
  vec2 descarga(vec2 p, float ang, float s) {
    float c = cos(ang), n = sin(ang);
    vec2 q = vec2(c * p.x + n * p.y, -n * p.x + c * p.y);
    if (q.x < 0.0) return vec2(1.0);
    float cresce = smoothstep(0.0, 0.12, q.x);
    float torto = (quina(q.x * 9.0, s) * 0.2 + quina(q.x * 27.0, s + 3.0) * 0.06) * cresce;
    // distância de verdade ao traço: sem isto, os trechos íngremes afinam até virar pontinhos
    float adiante = (quina(q.x * 9.0 + 0.036, s) * 0.2 + quina(q.x * 27.0 + 0.108, s + 3.0) * 0.06) * cresce;
    float inclina = (adiante - torto) / 0.004;
    float de = 0.14 + 0.2 * hash(vec2(s, 8.0));
    float lado = hash(vec2(s, 5.0)) < 0.5 ? -1.0 : 1.0;
    float alto = quina(de * 9.0, s) * 0.2 + quina(de * 27.0, s + 3.0) * 0.06;
    float g = abs(q.y - alto - lado * (q.x - de) * 0.75 - quina(q.x * 19.0, s + 6.0) * 0.09 * smoothstep(de, de + 0.06, q.x));
    return vec2(abs(q.y - torto) / sqrt(1.0 + inclina * inclina), q.x > de && q.x < de + 0.24 ? g * 0.6 : 1.0);
  }

  // o caminho do raio, do alto da carta até o centro
  float caminho(float y, float s) {
    return (quina(y * 6.0, s) * 0.3 + quina(y * 19.0, s + 2.0) * 0.09 + quina(y * 47.0, s + 4.0) * 0.03) * smoothstep(0.0, 0.1, y);
  }

  float luma(vec3 c) { return dot(c, vec3(0.4, 0.35, 0.25)); }

  void main() {
    vec2 p = vec2((vUv.x - uCentro.x) * uAspecto, vUv.y - uCentro.y);
    float r = length(p);
    vec2 dir = p / max(r, 0.001);

    // a onda empurra a imagem ao passar
    float anel = exp(-pow((r - uOnda) / 0.07, 2.0)) * step(0.001, uOnda);
    vec2 q = p - dir * anel * 0.07;
    // derretida, ela escorre em colunas grossas e se retorce
    float coluna = ruido(vec2(p.x * 11.0, 3.0)) * 0.65 + ruido(vec2(p.x * 31.0, 9.0)) * 0.35;
    float quente = uDerrete * (0.25 + 0.75 * coluna);
    q.y += quente * 0.42 * smoothstep(0.62, -0.2, p.y);
    q.x += uDerrete * 0.09 * sin(p.y * 13.0 + coluna * 7.0);
    vec3 cor = arteEm(q, vec2(0.006 * uDerrete + 0.012 * anel, 0.0));
    // metal quente: as cores se juntam em faixas acesas
    float brasa = fract(luma(cor) * 2.6 + coluna * 1.4 + uDerrete * 0.8);
    cor = mix(cor, mix(vec3(0.36, 0.02, 0.62), vec3(1.0, 0.45, 1.0), smoothstep(0.35, 0.95, brasa)), uDerrete * 0.6);

    // sem luz
    vec3 escuro = vec3(0.022, 0.0, 0.05) + vec3(0.1, 0.02, 0.17) * luma(cor);
    cor = mix(cor, escuro, uApagao);

    // os traços da ilustração acendem, e a corrente corre por eles até onde o raio vai cair
    if (uFios > 0.0) {
      const float E = 0.0042;
      vec2 treme = (vec2(hash(vec2(uSemente, 1.0)), hash(vec2(uSemente, 2.0))) - 0.5) * 0.012 * uFios;
      vec2 f = q + treme;
      float gx = luma(arteEm(f + vec2(E, 0.0), vec2(0.0))) - luma(arteEm(f - vec2(E, 0.0), vec2(0.0)));
      float gy = luma(arteEm(f + vec2(0.0, E), vec2(0.0))) - luma(arteEm(f - vec2(0.0, E), vec2(0.0)));
      float traco = smoothstep(0.05, 0.22, length(vec2(gx, gy)));
      // a corrente falha em trechos
      float falha = smoothstep(0.3, 0.55, ruido(p * 7.0 + uSemente * 2.3));
      float pulso = pow(0.5 + 0.5 * sin((r + uCorrente) * 26.0 + ruido(p * 5.0) * 5.0), 5.0);
      float aceso = traco * (0.28 + 0.5 * falha + 1.4 * pulso) * uFios;
      cor += mix(vec3(0.5, 0.08, 0.95), vec3(1.0, 0.88, 1.0), min(1.0, aceso * 0.75)) * aceso;
    }

    // descargas: em repouso saem do centro; no impacto, se espalham pelo chão
    float forca = max(uTinta, uRaio * 0.8);
    if (forca > 0.0) {
      float fio = 0.0, brilho = 0.0;
      float solto = step(0.01, uRaio);
      for (float i = 0.0; i < 6.0; i++) {
        float s = i * 7.0 + 2.0 + mix(uCentro.x * 40.0, uQual * 11.0 + floor(uSemente), solto);
        float ang = (i + 0.5) * 1.0472 + (hash(vec2(s, 1.0)) - 0.5) * 0.9;
        vec2 d = descarga(p, ang, s);
        float alcance = 0.16 + 0.95 * forca;
        float vai = smoothstep(alcance, alcance - 0.1, r) * smoothstep(0.1, 0.17, r + uRaio);
        float g = (0.0035 + 0.004 * uRaio) * (1.0 - 0.35 * min(r, 1.0));
        fio = max(fio, max(smoothstep(g, g * 0.35, d.x), smoothstep(g * 0.75, g * 0.2, d.y) * 0.95) * vai);
        brilho = max(brilho, vai * max(exp(-d.x * (95.0 - 40.0 * uRaio)), 0.7 * exp(-d.y * 110.0)));
      }
      cor = mix(cor, vec3(0.14, 0.0, 0.3), brilho * 0.45);
      cor += vec3(0.6, 0.16, 0.95) * brilho * (0.5 + 0.5 * uRaio);
      cor = mix(cor, vec3(1.0, 0.96, 1.0), fio);
    }

    // o raio: um tronco grosso do alto ao centro, com galhos que não chegam
    if (uRaio > 0.0) {
      float s = uQual * 17.0 + 3.0 + floor(uSemente * 0.6);
      float tronco = p.y > -0.01 ? abs(p.x - caminho(p.y, s)) : 1.0;
      float grosso = (0.006 + 0.014 * uRaio) * (0.75 + 0.5 * hash(vec2(floor(p.y * 40.0), s)));
      float luz = smoothstep(grosso, grosso * 0.55, tronco);
      float halo = exp(-tronco * (26.0 - 14.0 * uRaio)) * step(-0.01, p.y);
      for (float i = 0.0; i < 5.0; i++) {
        float y0 = 0.1 + 0.1 * i + 0.06 * hash(vec2(i, s));
        float lado = hash(vec2(i, s + 1.0)) < 0.5 ? -1.0 : 1.0;
        float cai = y0 - p.y;
        float len = 0.14 + 0.2 * hash(vec2(i, s + 2.0));
        if (cai > 0.0 && cai < len) {
          float x = caminho(y0, s) + lado * cai * (0.7 + 0.9 * hash(vec2(i, s + 3.0))) + quina(p.y * 24.0, s + i) * 0.07 * smoothstep(0.0, 0.05, cai);
          float g = abs(p.x - x);
          float fino = grosso * 0.45 * (1.0 - cai / len);
          luz = max(luz, smoothstep(fino, fino * 0.4, g));
          halo = max(halo, 0.7 * exp(-g * 55.0) * (1.0 - cai / len));
        }
      }
      halo = max(halo, exp(-r * 9.0) * 1.2);
      cor += vec3(0.66, 0.2, 1.0) * halo * uRaio;
      cor = mix(cor, vec3(1.0, 0.97, 1.0), luz * step(0.02, uRaio));
    }

    cor += vec3(0.9, 0.5, 1.0) * anel * 0.35;
    // o estalo queima a imagem em roxo e branco
    float claro = luma(cor);
    cor = mix(cor, mix(vec3(0.2, 0.0, 0.4), vec3(1.0, 0.92, 1.0), smoothstep(0.12, 0.55, claro + 0.35 * exp(-r * 3.0))), uClarao);
    gl_FragColor = vec4(cor, 1.0);
  }
`;

const CHOQUE_MS = 2500;
/** Quando cai o raio de verdade, o terceiro. */
export const RAIO_CAIU_MS = 1450;
const QUEDAS = [0.03, RAIO_CAIU_MS / 2000, RAIO_CAIU_MS / 1000];

const entre = (t: number, a: number, b: number) => t >= a && t < b;
/** Lâmpada ruim: liga e desliga em cortes. */
const pisca = (t: number, desde: number, ligada: number[]) => ligada[Math.min(ligada.length - 1, Math.floor((t - desde) / 0.07))];

function choque(ms: number, de: number, para: number): Quadro {
  const t = ms / 1000;
  const qual = t >= QUEDAS[2] ? 2 : t >= QUEDAS[1] ? 1 : 0;
  const desde = t - QUEDAS[qual];
  // cai de uma vez, falha e se apaga; o último segura
  const duracao = [0.17, 0.24, 0.5][qual];
  const forca = [0.3, 0.55, 1][qual];
  const raio = desde < 0 || desde > duracao || entre(desde, 0.06, 0.09) ? 0 : forca * (1 - 0.65 * faixa(desde, duracao * 0.4, duracao));
  const caiu = qual === 2;
  const volta = faixa(t, 1.75, 2.5);
  return {
    tinta: caiu ? mistura(1, para, volta) * (t < 1.95 ? 0 : 1) : t < 0.03 ? de : 0,
    // o silêncio antes do terceiro: tudo apaga
    apagao: caiu ? (t < 1.95 ? 0 : pisca(t, 1.95, [0.8, 0, 0.6, 0.1, 0])) : t < 0.2 ? 0.55 : t < 1.24 ? 0.93 : 1,
    fios: caiu ? 0 : t < 0.2 ? 0 : t < 1.24 ? 0.45 + 0.55 * faixa(t, 0.75, 1.2) : 0,
    corrente: t * (0.55 + 0.5 * t),
    raio,
    qual,
    onda: raio || desde < 0.45 ? 0.02 + desde * (1.4 + 0.8 * qual) : 0,
    derrete: caiu ? (t < 1.5 ? 0 : 1 - faixa(t, 1.62, 2.3) ** 0.7) : 0,
    clarao: caiu ? (desde < 0.08 ? 1 : 0) : desde < 0.04 ? 0.35 * (qual + 1) : 0,
  };
}

const PASSO_MS = 420;
/** Uma queda curta de luz: apaga, os fios acendem e volta. */
const passo = (ms: number, de: number, para: number): Quadro => {
  const t = ms / PASSO_MS;
  const apagada = entre(t, 0.08, 0.4) || entre(t, 0.52, 0.72);
  return { ...repouso(t < 0.45 ? de : para), apagao: apagada ? 0.85 : 0, fios: apagada ? 0.7 : 0, corrente: t * 0.6 };
};

const repouso = (tinta: number): Quadro => ({ tinta, apagao: 0, fios: 0, corrente: 0, raio: 0, qual: 0, onda: 0, derrete: 0, clarao: 0 });

const EFEITO: Efeito = { fragment: FRAGMENT, repouso, choque, choqueMs: CHOQUE_MS, passo, passoMs: PASSO_MS, intervalo: 33 };

export default function RaioEnergia(props: EfeitoProps) {
  return <EfeitoDaArte {...props} efeito={EFEITO} />;
}
