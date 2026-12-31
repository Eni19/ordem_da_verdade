// Boca de Sangue: veias tomam a ilustração, a carne se rasga no meio dela, uma boca se abre e morde.

import EfeitoDaArte, { faixa, mistura, suave, type Efeito, type EfeitoProps, type Quadro } from '@/components/EfeitoDaArte';

const FRAGMENT = /* glsl */ `
  uniform float uTinta;     // até onde as veias chegaram (0..1)
  uniform float uPulso;     // batida do coração
  uniform float uRasgo;     // comprimento do rasgo
  uniform float uBoca;      // abertura da boca
  uniform float uSombra;    // a carta mergulha no sangue escuro
  uniform float uTreme;     // solavanco da mordida
  uniform float uRespingo;  // até onde o sangue espirrou
  uniform float uSeca;      // os respingos somem

  // veias que saem do centro e se bifurcam; não usam o ângulo direto, para não ter emenda
  float veias(vec2 p, float r, float escala, float grossura, float semente) {
    vec2 dir = p / max(r, 0.0001);
    vec2 torto = vec2(ruido(p * 8.0 + semente), ruido(p * 8.0 + 31.0 + semente)) - 0.5;
    float n = ruido(dir * escala + torto * 1.5 + r * 1.3 + 17.0 + semente);
    return grossura * min(1.0, 0.06 / max(r, 0.03) + 0.35) - abs(n - 0.5);
  }

  // dentes de um lado: x = tinta do dente, y = claridade
  vec2 dentes(float e, float y, float lado, float perfil, float tamanho) {
    float casa = y * 18.0 + lado * 0.25 + 0.25;
    float id = floor(casa);
    float h = hash(vec2(id, lado * 3.0 + 5.0));
    float len = tamanho * (0.65 + 0.7 * h) * sqrt(perfil);
    float k = e / max(len, 0.0001);
    // curvados para dentro da garganta
    float f = fract(casa) - 0.5 + (h - 0.5) * 0.25 * k + 0.22 * k * k * sign(y);
    float meia = 0.5 * pow(max(0.0, 1.0 - k), 0.75);
    float dentro = smoothstep(-0.2, -0.14, k) * smoothstep(meia, meia - 0.06, abs(f));
    float risco = smoothstep(0.05, 0.13, meia - abs(f)) * (0.55 + 0.45 * smoothstep(-0.1, 0.55, k)) * (0.78 + 0.22 * step(0.45, ruido(vec2(f * 26.0, k * 3.0 + id))));
    return vec2(dentro, risco);
  }

  void main() {
    vec2 p = vec2((vUv.x - uCentro.x) * uAspecto, vUv.y - uCentro.y);
    p += uTreme * 0.022 * vec2(sin(uSemente * 9.0), cos(uSemente * 7.0));
    p *= 1.0 - 0.1 * uBoca;
    float r = length(p);

    // o rasgo: um corte de cima a baixo, torto como carne que cede
    const float ALTURA = 0.3;
    float alto = ALTURA * uRasgo + 0.0001;
    float t = min(1.0, abs(p.y) / alto);
    float perfil = pow(max(0.0, 1.0 - t * t), 0.6) * step(0.01, uRasgo);
    float x = p.x + 0.018 * sin(p.y * 11.0 + 1.0) + (ruido(vec2(p.y * 24.0, 3.0)) - 0.5) * 0.02;
    float w = 0.185 * uBoca * perfil;
    float d = w - abs(x);

    // a ilustração é a pele: bate com o coração e é empurrada para os lados pela boca
    vec2 q = p * (1.0 - uPulso * 0.07 * exp(-r * 2.5));
    q.x -= sign(x) * w * exp(-max(0.0, -d) * 7.0) * 0.85;
    vec3 cor = arteEm(q, vec2(0.004 * uPulso + 0.01 * uTreme, 0.0));
    cor *= mix(vec3(1.0), vec3(0.4, 0.13, 0.13), uSombra * (0.55 + 0.45 * smoothstep(0.1, 0.5, r)));

    // veias, das grossas às finas
    float alcance = uTinta * 0.95;
    float chega = smoothstep(alcance, alcance - 0.14, r + (ruido(p * 13.0) - 0.5) * 0.16);
    // no centro elas se afundam na pele; em repouso deixam livre a figura do meio
    float miolo = mix(0.17, 0.035, min(1.0, uSombra * 1.6));
    chega *= smoothstep(miolo, miolo + 0.09, r + (ruido(p * 30.0) - 0.5) * 0.05);
    if (chega > 0.0) {
      float incha = 1.0 + uPulso * 0.8;
      float v = max(veias(p, r, 5.0, 0.062 * incha, 0.0), veias(p, r, 11.0, 0.04 * incha, 7.3) - 0.03 * smoothstep(0.16, 0.08, r));
      vec3 sangue = mix(vec3(0.42, 0.0, 0.02), vec3(0.95, 0.09, 0.05), smoothstep(0.012, 0.045, v) * (0.55 + 0.45 * uPulso));
      cor = mix(cor, vec3(0.07, 0.0, 0.01), smoothstep(-0.022, -0.004, v) * chega);
      cor = mix(cor, sangue, smoothstep(0.0, 0.01, v) * chega);
    }

    // carne aberta em volta da boca, em traço de nanquim
    float beico = 0.062 * uRasgo * sqrt(perfil) * (0.45 + 0.55 * uBoca) * (0.8 + 0.4 * ruido(vec2(p.y * 17.0, sign(x) * 4.0)));
    if (d <= 0.0 && -d < beico) {
      float v = -d / beico;
      float fibra = ruido(vec2(p.y * 75.0 + v * 5.0 * sign(p.y), v * 1.6 + sign(x) * 9.0));
      vec3 carne = mix(vec3(0.86, 0.3, 0.14), vec3(0.4, 0.03, 0.03), smoothstep(0.1, 0.9, v));
      carne = mix(carne, vec3(0.09, 0.0, 0.01), smoothstep(0.52, 0.6, fibra));
      cor = mix(carne, vec3(0.05, 0.0, 0.005), max(smoothstep(0.8, 0.95, v), smoothstep(0.1, 0.0, v)));
    }

    // a garganta, em anéis que engolem
    if (d > 0.0) {
      float fundo = length(vec2(x / max(w, 0.001), p.y / alto));
      float anel = fract(fundo * 4.5 + uPulso * 0.7 + (ruido(p * 20.0) - 0.5) * 0.35);
      cor = mix(vec3(0.015, 0.0, 0.0), vec3(0.5, 0.04, 0.03), fundo * fundo * smoothstep(0.15, 0.6, anel) * smoothstep(1.0, 0.85, anel));
    }

    // duas fileiras de dentes de cada lado; fechada, elas se cruzam
    if (perfil > 0.0) {
      for (float lado = -1.0; lado < 2.0; lado += 2.0) {
        float e = w - lado * x;
        vec2 atras = dentes(e - 0.03 * uBoca, p.y + 0.02, lado, perfil, 0.075);
        cor = mix(cor, vec3(0.42, 0.17, 0.09) * atras.y, atras.x * step(0.0, d));
      }
      for (float lado = -1.0; lado < 2.0; lado += 2.0) {
        vec2 frente = dentes(w - lado * x, p.y, lado, perfil, 0.082);
        cor = mix(cor, mix(vec3(0.07, 0.0, 0.0), vec3(1.0, 0.83, 0.6), frente.y), frente.x);
      }
    }

    // o sangue que a mordida espirra
    if (uRespingo > 0.0 && uSeca < 1.0) {
      for (float k = 0.0; k < 2.0; k++) {
        vec2 g = p * (13.0 + k * 13.0) + k * 5.0;
        vec2 casa = floor(g);
        float h = hash(casa + 2.0);
        vec2 gota = fract(g) - 0.5 - (vec2(hash(casa + 9.0), hash(casa + 4.0)) - 0.5) * 0.5;
        // pingos esticados para longe da boca
        vec2 dir = normalize(p + 0.0001);
        float ao = dot(gota, dir);
        vec2 forma = vec2(ao * 0.55, dot(gota, vec2(-dir.y, dir.x)) * 1.25);
        float raio = (0.1 + 0.24 * hash(casa + 6.0)) * step(0.62, h) * step(0.05, abs(p.x)) * step(r, uRespingo * (0.4 + 0.6 * h)) * (1.0 - uSeca);
        float s = raio - length(forma) - (ruido(g * 5.0) - 0.5) * 0.06;
        cor = mix(cor, vec3(0.1, 0.0, 0.01), smoothstep(-0.05, 0.0, s) * step(0.01, raio));
        cor = mix(cor, vec3(0.68, 0.02, 0.03), smoothstep(0.02, 0.06, s) * step(0.01, raio));
      }
    }

    gl_FragColor = vec4(cor, 1.0);
  }
`;

/** Uma batida: sobe de estalo e solta devagar. */
const batida = (t: number, quando: number) => (t < quando ? 0 : Math.min(1, (t - quando) / 0.05) * Math.exp(-Math.max(0, t - quando - 0.05) * 9));

const CHOQUE_MS = 2400;
/** Quando a boca está aberta e pode engolir. */
export const BOCA_ABRIU_MS = 700;
/** Quando ela morde. */
export const BOCA_MORDEU_MS = 1420;

/** Duas batidas, a carne rasga, a boca se abre faminta, morde e cicatriza. */
function choque(ms: number, de: number, para: number): Quadro {
  const t = ms / 1000;
  const mordeu = faixa(t, 1.36, 1.42);
  const abriu = faixa(t, 0.56, 0.68);
  // abre além da conta, recua e fica se escancarando em trancos
  const boca = abriu * (1 + 0.12 * Math.sin(Math.PI * faixa(t, 0.64, 0.82))) * (0.86 + 0.14 * faixa(t, 0.95, 1.05) + 0.08 * faixa(t, 1.2, 1.3));
  const some = suave(faixa(t, 1.85, 2.4));
  return {
    tinta: t < 1.85 ? mistura(de, 1, suave(faixa(t, 0, 0.6))) : mistura(1, para, some),
    pulso: batida(t, 0.04) * 0.8 + batida(t, 0.32) + batida(t, 1.42) * 0.9,
    rasgo: suave(faixa(t, 0.5, 0.64)) * (1 - suave(faixa(t, 1.8, 2.12))),
    boca: boca * (1 - mordeu * mordeu),
    sombra: suave(faixa(t, 0.05, 0.6)) * (1 - some),
    treme: t < 1.4 ? 0.35 * abriu * (1 - faixa(t, 0.68, 0.85)) : 1 - faixa(t, 1.4, 1.68),
    respingo: faixa(t, 1.4, 1.52),
    seca: faixa(t, 1.75, 2.35),
  };
}

const PASSO_MS = 620;
/** O coração bate e as veias avançam ou recuam. */
const passo = (ms: number, de: number, para: number): Quadro => {
  const t = ms / 1000;
  return { ...repouso(mistura(de, para, suave(faixa(t, 0.02, 0.5)))), pulso: batida(t, 0) + batida(t, 0.22) * 0.7, sombra: 0.4 * Math.sin(Math.PI * faixa(t, 0, 0.62)) };
};

const repouso = (tinta: number): Quadro => ({ tinta, pulso: 0, rasgo: 0, boca: 0, sombra: 0, treme: 0, respingo: 0, seca: 0 });

const EFEITO: Efeito = {
  fragment: FRAGMENT,
  repouso,
  choque,
  choqueMs: CHOQUE_MS,
  passo,
  passoMs: PASSO_MS,
  intervalo: 33,
};

export default function BocaSangue(props: EfeitoProps) {
  return <EfeitoDaArte {...props} efeito={EFEITO} />;
}
