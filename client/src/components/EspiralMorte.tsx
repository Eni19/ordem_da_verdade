// Espiral de Morte: piche que se enrola sobre a ilustração e a torce junto.

import EfeitoDaArte, { faixa, mistura, suave, type Efeito, type EfeitoProps, type Quadro } from '@/components/EfeitoDaArte';

const FRAGMENT = /* glsl */ `
  uniform float uTinta;     // quanto da espiral já se enrolou (0..1)
  uniform float uGiro;      // torção da ilustração
  uniform float uPuxa;      // a ilustração é sugada para o centro
  uniform float uSombra;    // escuridão que fecha pelas bordas
  uniform float uPalpebra;  // 0 aberta, 1 fechada

  const float VOLTAS = 7.5;
  const float RAIO = 0.016;
  const float ABRE = 1.62;

  // x: dentro da tinta (>0); y: posição na largura do traço (-1..1); z: volta
  vec3 traco(vec2 p) {
    // a mão treme
    p += (vec2(ruido(p * 7.0 + uSemente), ruido(p * 7.0 + 31.0 + uSemente)) - 0.5) * 0.028;
    float r = max(length(p), 0.0005);
    float a = atan(p.y, p.x) / 6.28318;
    float f = log(r / RAIO) / log(ABRE);
    float u = a + floor(f - a + 0.5);
    float d = f - u;
    // enrola de fora para dentro; a ponta é um espinho
    float ponta = mix(VOLTAS + 0.3, -0.5, uTinta);
    float existe = smoothstep(ponta, ponta + 1.6, u) * smoothstep(VOLTAS + 0.3, VOLTAS - 1.2, u);
    // a pressão do pincel muda ao longo do traço
    float largura = 0.07 + 0.3 * pow(ruido(vec2(u * 3.1, uSemente * 0.35)), 1.4) + 0.05 * ruido(vec2(u * 17.0, uSemente));
    // espinhos para fora, inclinados no sentido da volta
    float dente = fract(u * 9.0 + d * 1.6);
    float espinho = pow(1.0 - dente, 5.0) * step(0.45, hash(vec2(floor(u * 9.0 + d * 1.6), 5.0)));
    if (d > 0.0) largura += espinho * 0.3;
    // borda em cerdas
    largura += (ruido(vec2(u * 60.0, d * 14.0 + uSemente)) - 0.5) * 0.07;
    largura = largura * existe - (1.0 - existe) * 0.25;
    return vec3(largura - abs(d), d / max(largura, 0.001), u);
  }

  void main() {
    vec2 p = vec2((vUv.x - uCentro.x) * uAspecto, vUv.y - uCentro.y);
    float r = length(p);

    // a ilustração se torce e escorre para o centro
    float forca = exp(-r * 3.4);
    float ang = uGiro * forca;
    float c = cos(ang), s = sin(ang);
    vec2 q = mat2(c, s, -s, c) * p;
    q *= 1.0 + uPuxa * forca * 2.2;
    // as cores se separam onde o tempo rasga, como nas bordas da própria arte
    vec2 racha = normalize(p + 0.0001) * 0.012 * forca * min(1.0, abs(uGiro));
    vec3 cor = arteEm(q, racha);

    vec3 t = traco(p);
    float tinta = smoothstep(0.0, 0.035, t.x);

    // hachuras finas que acompanham a volta, mais cerradas perto do centro e conforme a tinta avança
    float existeAqui = smoothstep(mix(VOLTAS + 0.3, -0.5, uTinta), mix(VOLTAS + 0.3, -0.5, uTinta) + 1.8, t.z);
    float passo = log(max(r, 0.0005) / RAIO) / log(ABRE) - atan(p.y, p.x) / 6.28318;
    float fio2 = abs(fract(passo * 7.0 + (ruido(p * 12.0 + uSemente) - 0.5) * 0.5) - 0.5) * 2.0;
    float falha = ruido(vec2(t.z * 6.0, floor(passo * 7.0) * 3.7 + uSemente * 0.5));
    float hachura = smoothstep(0.42, 0.2, fio2) * smoothstep(0.42, 0.62, falha + (0.35 - r) * 0.5) * existeAqui;
    cor *= 1.0 - hachura * 0.9;

    // pincel seco: falhas compridas por onde a arte aparece
    float seco = smoothstep(0.66, 0.74, ruido(vec2(t.z * 4.0, t.y * 5.0 + 20.0))) * smoothstep(0.15, 0.6, abs(t.y));
    tinta *= 1.0 - seco * 0.75;

    // fio de osso só de um lado, para o piche se ler também no escuro
    float halo = smoothstep(-0.05, -0.015, t.x) * smoothstep(0.02, -0.01, t.x) * step(t.y, 0.0) * existeAqui * step(0.4, ruido(vec2(t.z * 8.0, uSemente + 3.0)));
    cor = mix(cor, vec3(0.018, 0.02, 0.022), tinta);
    cor = mix(cor, vec3(0.8, 0.88, 0.86), halo * 0.8);

    // a escuridão fecha pelas bordas
    float borda = 1.0 - smoothstep(0.16, 0.8, r + ruido(p * 9.0 + uSemente) * 0.1);
    cor *= mix(1.0, borda, uSombra);

    // pálpebras: o piscar de olhos do Surto temporal
    float arco = (1.0 - uPalpebra) * 0.95 * (1.0 - 0.9 * pow(abs(vUv.x - 0.5) * 2.0, 2.0) * uPalpebra);
    float franja = ruido(vec2(p.x * 40.0, uSemente)) * 0.03 * step(0.001, uPalpebra);
    float fechado = smoothstep(arco - 0.012, arco + 0.004, abs(p.y) + franja) * step(0.001, uPalpebra);
    cor = mix(cor, vec3(0.012), fechado);

    gl_FragColor = vec4(cor, 1.0);
  }
`;

const CHOQUE_MS = 2000;
/** Quando as pálpebras se abrem, no piscar. */
const PISCOU_MS = 1250;
const PASSO_MS = 620;

/** O golpe inteiro: arma devagar, dispara, segura no escuro e larga a tinta que fica. */
function choque(ms: number, de: number, para: number, piscar: boolean): Quadro {
  const t = ms / 1000;
  const enrola = Math.pow(faixa(t, 0, 0.9), 2.2);
  const solta = suave(faixa(t, piscar ? 1.1 : 1.25, 2));
  return {
    tinta: t < 1.1 ? mistura(de, 1, enrola) : mistura(1, para, solta),
    // recua um pouco antes de torcer
    giro: (-0.5 * Math.sin(Math.PI * faixa(t, 0, 0.35)) + 5.2 * Math.pow(faixa(t, 0.2, 1.05), 2.4)) * (1 - solta),
    puxa: Math.pow(faixa(t, 0.45, 1.05), 3) * (1 - solta),
    sombra: 0.85 * suave(faixa(t, 0.1, 0.9)) * (1 - solta),
    palpebra: piscar ? Math.pow(faixa(t, 0.88, 0.99), 2) * (1 - suave(faixa(t, PISCOU_MS / 1000 - 0.05, 1.6))) : 0,
  };
}

/** Uma rodada: a espiral arma junto com o dado e avança de um golpe. */
function passo(ms: number, de: number, para: number): Quadro {
  const t = ms / PASSO_MS;
  const golpe = 1 - Math.pow(1 - faixa(t, 0.38, 0.62), 3);
  return {
    tinta: mistura(de, para, golpe),
    giro: t < 0.38 ? -0.35 * suave(faixa(t, 0, 0.3)) : mistura(1.5, 0, 1 - Math.pow(1 - faixa(t, 0.42, 1), 2)),
    puxa: 0,
    sombra: 0.7 * (1 - Math.abs(faixa(t, 0.2, 1) * 2 - 0.7)),
    palpebra: 0,
  };
}

const criarEfeito = (piscar: boolean): Efeito => ({
  fragment: FRAGMENT,
  repouso: (tinta) => ({ tinta, giro: 0, puxa: 0, sombra: 0, palpebra: 0 }),
  choque: (ms, de, para) => choque(ms, de, para, piscar),
  choqueMs: CHOQUE_MS,
  passo,
  passoMs: PASSO_MS,
});
const EFEITO = criarEfeito(false);
/** A carta fecha no preto no meio do golpe: o piscar de olhos do Surto temporal. */
const EFEITO_PISCANDO = criarEfeito(true);

export default function EspiralMorte({ piscar = false, ...props }: EfeitoProps & { piscar?: boolean }) {
  return <EfeitoDaArte {...props} efeito={piscar ? EFEITO_PISCANDO : EFEITO} />;
}
