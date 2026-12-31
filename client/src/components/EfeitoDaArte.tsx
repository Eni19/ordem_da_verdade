// Efeito que redesenha a ilustração de uma carta de poder com um shader (EspiralMorte, EscritaConhecimento, BocaSangue).
// Usa o renderizador compartilhado dos dados e só gasta enquanto se move: em repouso fica o último
// quadro, e sem nada para mostrar a arte original aparece.

import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { desenharEm, prepararCena } from '@/components/HoloDie';

const VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

/** Começo comum dos shaders: a arte, o ruído do traço e a leitura da arte como `background-size: cover`. */
export const GLSL_ARTE = /* glsl */ `
  uniform sampler2D uArte;
  uniform float uArteAspecto;
  uniform float uAspecto;
  uniform vec2 uCentro;
  uniform float uSemente;   // muda poucas vezes por segundo: o traço ferve
  varying vec2 vUv;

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

  // a arte no ponto q (medido a partir do centro), com as cores separadas por "racha"
  vec3 arteEm(vec2 q, vec2 racha) {
    vec2 uv = vec2(q.x / uAspecto + uCentro.x, q.y + uCentro.y);
    uv.x = (uv.x - 0.5) * min(1.0, uAspecto / uArteAspecto) + 0.5;
    return vec3(texture2D(uArte, dentro(uv + racha)).r, texture2D(uArte, dentro(uv)).g, texture2D(uArte, dentro(uv - racha)).b);
  }
`;

/** Os números de um quadro; cada chave vira o uniform "uChave". `tinta` é quanto do efeito já tomou a carta. */
export type Quadro = { tinta: number } & Record<string, number>;

export interface Efeito {
  fragment: string;
  uniforms?: () => Record<string, THREE.IUniform>;
  repouso: (tinta: number) => Quadro;
  /** A animação inteira. */
  choque: (ms: number, de: number, para: number) => Quadro;
  choqueMs: number;
  /** Mudança curta, sem golpe (uma rodada). */
  passo: (ms: number, de: number, para: number) => Quadro;
  passoMs: number;
  /** Intervalo mínimo entre desenhos, para efeitos pesados (0 = a taxa da tela). */
  intervalo?: number;
}

export const faixa = (t: number, a: number, b: number) => Math.max(0, Math.min(1, (t - a) / (b - a)));
export const suave = (x: number) => x * x * (3 - 2 * x);
export const mistura = (a: number, b: number, x: number) => a + (b - a) * x;

/** O golpe já passou de `ms`? `vez` muda a cada golpe (0 = nenhum ainda); na hora, com movimento reduzido. */
export function useDepoisDoGolpe(vez: number, ms: number) {
  const [passou, setPassou] = useState(0);
  useEffect(() => {
    if (!vez) return;
    const reduzido = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const t = window.setTimeout(() => setPassou(vez), reduzido ? 0 : ms);
    return () => window.clearTimeout(t);
  }, [vez, ms]);
  return passou === vez;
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

export interface EfeitoProps {
  arte: string;
  /** Quanto do efeito fica na carta em repouso (0 = nada). */
  tinta: number;
  /** Quando este número sobe, a animação inteira acontece. */
  golpe: number;
  /** Quando este número sobe, acontece só a mudança curta (`passo`), se a carta estiver à vista. */
  tranco?: number;
  /** Centro do efeito, em fração da carta a partir do alto à esquerda. */
  centro?: [number, number];
}

/** `efeito` precisa ser estável (constante do módulo): trocar refaz a cena. */
export default function EfeitoDaArte({ arte, tinta, golpe, tranco = 0, centro = [0.5, 0.3], efeito }: EfeitoProps & { efeito: Efeito }) {
  const telaRef = useRef<HTMLCanvasElement>(null);
  const tocar = useRef<((para: number, comGolpe: boolean) => void) | null>(null);
  const anterior = useRef({ tinta, golpe, tranco });
  const alvo = useRef(tinta);
  alvo.current = tinta;
  const [cx, cy] = centro;

  useEffect(() => {
    const tela = telaRef.current!;
    const ctx = tela.getContext('2d')!;
    const uniforms: Record<string, THREE.IUniform> = {
      uArte: { value: null },
      uArteAspecto: { value: 1 },
      uAspecto: { value: 1 },
      uCentro: { value: new THREE.Vector2(cx, 1 - cy) },
      uSemente: { value: 1 },
      ...efeito.uniforms?.(),
    };
    const nomes = Object.keys(efeito.repouso(0)).map((chave) => [chave, `u${chave[0].toUpperCase()}${chave.slice(1)}`]);
    for (const [, nome] of nomes) uniforms[nome] = { value: 0 };
    const geometria = new THREE.PlaneGeometry(2, 2);
    const material = new THREE.ShaderMaterial({ uniforms, vertexShader: VERTEX, fragmentShader: GLSL_ARTE + efeito.fragment, depthTest: false, depthWrite: false });
    const cena = new THREE.Scene();
    const plano = new THREE.Mesh(geometria, material);
    plano.frustumCulled = false;
    cena.add(plano);
    const camera = new THREE.Camera();

    let vivo = true;
    let pronta = false;
    let quadro = 0;
    let agoraTinta = alvo.current;
    let noGolpe = false;

    const desenhar = (q: Quadro, semente: number) => {
      agoraTinta = q.tinta;
      const aVista = Object.values(q).some((v) => Math.abs(v) > 0.001);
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
      for (const [chave, nome] of nomes) uniforms[nome].value = q[chave];
      uniforms.uSemente.value = semente;
      desenharEm(ctx, cena, camera);
    };
    const repouso = () => desenhar(efeito.repouso(alvo.current), 1);

    // compilado em segundo plano: no primeiro desenho, travaria a página (e a animação de aprender o poder)
    Promise.all([carregar(arte), prepararCena(cena, camera)]).then(([textura]) => {
      if (!vivo) return;
      const img = textura.image as { width: number; height: number };
      uniforms.uArte.value = textura;
      uniforms.uArteAspecto.value = img.width / img.height;
      pronta = true;
      if (quadro) return;
      repouso();
      // manda a arte para a placa de vídeo numa folga, com a tela escondida: senão o primeiro golpe engasga
      const aquecer = () => {
        if (vivo && !quadro && tela.style.visibility === 'hidden') desenharEm(ctx, cena, camera);
      };
      if ('requestIdleCallback' in window) window.requestIdleCallback(aquecer, { timeout: 3000 });
      else setTimeout(aquecer, 1000);
    }).catch(() => {});

    tocar.current = (para, comGolpe) => {
      // no meio do golpe, uma mudança só troca aonde ele vai terminar
      if (quadro && noGolpe && !comGolpe) return;
      noGolpe = comGolpe;
      cancelAnimationFrame(quadro);
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        quadro = 0;
        repouso();
        return;
      }
      const de = agoraTinta;
      const inicio = performance.now();
      const duracao = comGolpe ? efeito.choqueMs : efeito.passoMs;
      let ultimo = -Infinity;
      const animar = (agora: number) => {
        const ms = Math.max(0, agora - inicio);
        if (ms >= duracao) {
          quadro = 0;
          repouso();
          return;
        }
        quadro = requestAnimationFrame(animar);
        // a folga evita pular um quadro a mais quando a tela não divide o intervalo certinho
        if (agora - ultimo < (efeito.intervalo ?? 0) - 4) return;
        ultimo = agora;
        // o traço ferve a 9 desenhos por segundo, como animação feita à mão
        desenhar((comGolpe ? efeito.choque : efeito.passo)(ms, de, comGolpe ? alvo.current : para), 1 + Math.floor(ms / 110) * 1.7);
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
  }, [arte, cx, cy, efeito]);

  useEffect(() => {
    const antes = anterior.current;
    if (antes.tinta === tinta && antes.golpe === golpe && antes.tranco === tranco) return;
    anterior.current = { tinta, golpe, tranco };
    if (antes.tinta === tinta && antes.golpe === golpe) {
      const { top, bottom, left, right } = telaRef.current!.getBoundingClientRect();
      if (bottom < 0 || top > window.innerHeight || right < 0 || left > window.innerWidth) return;
    }
    tocar.current?.(tinta, golpe > antes.golpe);
  }, [tinta, golpe, tranco]);

  return <canvas ref={telaRef} className="carta-tinta" aria-hidden />;
}
