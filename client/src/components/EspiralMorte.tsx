// Espiral de Morte: piche que se enrola sobre a ilustração e a torce junto.
// O desenho é um shader aplicado à própria arte, feito no renderizador compartilhado dos dados. Só
// gasta enquanto se move: em repouso fica o último quadro, e sem tinta a arte original aparece.

import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { desenharEm } from '@/components/HoloDie';

const VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const FRAGMENT = /* glsl */ `
  uniform sampler2D uArte;
  uniform float uArteAspecto;
  uniform float uAspecto;
  uniform vec2 uCentro;
  uniform float uTinta;     // quanto da espiral já se enrolou (0..1)
  uniform float uGiro;      // torção da ilustração
  uniform float uPuxa;      // a ilustração é sugada para o centro
  uniform float uSombra;    // escuridão que fecha pelas bordas
  uniform float uPalpebra;  // 0 aberta, 1 fechada
  uniform float uSemente;   // muda poucas vezes por segundo: o traço ferve
  varying vec2 vUv;

  const float VOLTAS = 7.5;
  const float RAIO = 0.016;
  const float ABRE = 1.62;

  float hash(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }
  float ruido(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
  }

  // fora da ilustração, ela se espelha; a margem fica de fora porque a borda das artes é colorida
  vec2 dentro(vec2 uv) {
    vec2 e = 1.0 - abs(1.0 - mod(uv, 2.0));
    return clamp(e, 0.012, 0.988);
  }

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
    vec2 uvArte = vec2(q.x / uAspecto + uCentro.x, q.y + uCentro.y);
    // mesmo corte do background-size: cover
    uvArte.x = (uvArte.x - 0.5) * min(1.0, uAspecto / uArteAspecto) + 0.5;
    // as cores se separam onde o tempo rasga, como nas bordas da própria arte
    vec2 racha = normalize(p + 0.0001) * 0.012 * forca * min(1.0, abs(uGiro));
    vec3 cor = vec3(texture2D(uArte, dentro(uvArte + racha)).r, texture2D(uArte, dentro(uvArte)).g, texture2D(uArte, dentro(uvArte - racha)).b);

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

interface Quadro {
  tinta: number;
  giro: number;
  puxa: number;
  sombra: number;
  palpebra: number;
}

const faixa = (t: number, a: number, b: number) => Math.max(0, Math.min(1, (t - a) / (b - a)));
const suave = (x: number) => x * x * (3 - 2 * x);
const mistura = (a: number, b: number, x: number) => a + (b - a) * x;

export const ESPIRAL_CHOQUE_MS = 2000;
/** Quando as pálpebras se abrem, no piscar. */
export const ESPIRAL_PISCOU_MS = 1250;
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
    palpebra: piscar ? Math.pow(faixa(t, 0.88, 0.99), 2) * (1 - suave(faixa(t, ESPIRAL_PISCOU_MS / 1000 - 0.05, 1.6))) : 0,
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

const texturas = new Map<string, Promise<THREE.Texture>>();
const carregar = (url: string) => {
  let textura = texturas.get(url);
  if (!textura) {
    textura = new THREE.TextureLoader().loadAsync(url);
    texturas.set(url, textura);
    textura.catch(() => texturas.delete(url));
  }
  return textura;
};

export default function EspiralMorte({ arte, tinta, golpe, piscar = false, centro = [0.5, 0.3] }: {
  arte: string;
  /** Quanto da espiral fica na carta em repouso (0 = nada). */
  tinta: number;
  /** Quando este número sobe, a animação inteira acontece. */
  golpe: number;
  piscar?: boolean;
  /** Centro da espiral, em fração da carta a partir do alto à esquerda. */
  centro?: [number, number];
}) {
  const telaRef = useRef<HTMLCanvasElement>(null);
  const tocar = useRef<((para: number, comGolpe: boolean) => void) | null>(null);
  const anterior = useRef({ tinta, golpe });
  const alvo = useRef(tinta);
  alvo.current = tinta;
  const [cx, cy] = centro;

  useEffect(() => {
    const tela = telaRef.current!;
    const ctx = tela.getContext('2d')!;
    const uniforms = {
      uArte: { value: null as THREE.Texture | null },
      uArteAspecto: { value: 1 },
      uAspecto: { value: 1 },
      uCentro: { value: new THREE.Vector2(cx, 1 - cy) },
      uTinta: { value: 0 },
      uGiro: { value: 0 },
      uPuxa: { value: 0 },
      uSombra: { value: 0 },
      uPalpebra: { value: 0 },
      uSemente: { value: 1 },
    };
    const geometria = new THREE.PlaneGeometry(2, 2);
    const material = new THREE.ShaderMaterial({ uniforms, vertexShader: VERTEX, fragmentShader: FRAGMENT, depthTest: false, depthWrite: false });
    const cena = new THREE.Scene();
    const plano = new THREE.Mesh(geometria, material);
    plano.frustumCulled = false;
    cena.add(plano);
    const camera = new THREE.Camera();

    let vivo = true;
    let pronta = false;
    let quadro = 0;
    let agoraTinta = alvo.current;

    const desenhar = (q: Quadro, semente: number) => {
      agoraTinta = q.tinta;
      const mexe = q.giro !== 0 || q.sombra > 0.001 || q.palpebra > 0;
      const aVista = q.tinta > 0.001 || mexe;
      tela.style.visibility = aVista ? 'visible' : 'hidden';
      if (!aVista || !pronta) return;
      const densidade = Math.min(window.devicePixelRatio, 2);
      const w = Math.round(tela.clientWidth * densidade);
      const h = Math.round(tela.clientHeight * densidade);
      if (!w || !h) return;
      if (tela.width !== w || tela.height !== h) {
        tela.width = w;
        tela.height = h;
      }
      uniforms.uAspecto.value = w / h;
      uniforms.uTinta.value = q.tinta;
      uniforms.uGiro.value = q.giro;
      uniforms.uPuxa.value = q.puxa;
      uniforms.uSombra.value = Math.max(0, q.sombra);
      uniforms.uPalpebra.value = q.palpebra;
      uniforms.uSemente.value = semente;
      desenharEm(ctx, cena, camera);
    };
    const repouso = () => desenhar({ tinta: alvo.current, giro: 0, puxa: 0, sombra: 0, palpebra: 0 }, 1);

    carregar(arte).then((textura) => {
      if (!vivo) return;
      const img = textura.image as { width: number; height: number };
      uniforms.uArte.value = textura;
      uniforms.uArteAspecto.value = img.width / img.height;
      pronta = true;
      if (!quadro) repouso();
    }).catch(() => {});

    tocar.current = (para, comGolpe) => {
      cancelAnimationFrame(quadro);
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        quadro = 0;
        repouso();
        return;
      }
      const de = agoraTinta;
      const inicio = performance.now();
      const duracao = comGolpe ? ESPIRAL_CHOQUE_MS : PASSO_MS;
      const animar = (agora: number) => {
        const ms = Math.max(0, agora - inicio);
        if (ms >= duracao) {
          quadro = 0;
          repouso();
          return;
        }
        // o traço ferve a 9 desenhos por segundo, como animação feita à mão
        desenhar(comGolpe ? choque(ms, de, para, piscar) : passo(ms, de, para), 1 + Math.floor(ms / 110) * 1.7);
        quadro = requestAnimationFrame(animar);
      };
      quadro = requestAnimationFrame(animar);
    };

    const observador = new ResizeObserver(() => {
      if (!quadro) repouso();
    });
    observador.observe(tela);

    return () => {
      vivo = false;
      tocar.current = null;
      cancelAnimationFrame(quadro);
      observador.disconnect();
      geometria.dispose();
      material.dispose();
    };
  }, [arte, cx, cy, piscar]);

  useEffect(() => {
    const antes = anterior.current;
    if (antes.tinta === tinta && antes.golpe === golpe) return;
    anterior.current = { tinta, golpe };
    tocar.current?.(tinta, golpe > antes.golpe);
  }, [tinta, golpe]);

  return <canvas ref={telaRef} className="carta-tinta" aria-hidden />;
}
