// Quadro do equipamento em three.js: a silhueta anatômica do autor (public/equipment/silhueta.webp)
// sobre o fundo escuro do quadro, desenhada por um shader no mesmo idioma do tórax da insanidade
// (thoraxScene.ts), mas no vermelho da ficha:
// - o coração bate e os vasos acendem em vermelho no ritmo;
// - contorno em rabisco neon em volta do corpo, fervendo (~8 trocas/s), em trechos que
//   alternam vermelho e branco (técnica do scribble-outline, feita no shader);
// - camada de glitch: rasgos por faixa, separação de cor e linhas finas verdes/vermelhas;
// - foco: os vasos em volta do ponto do corpo ligado ao slot ativo acendem;
// - ao abrir, a imagem se forma de um fluido escuro marmorizado (holo-formation), como o tórax.
//
// figureRect() diz exatamente onde a figura cai no quadro, para as linhas dos slots chegarem
// no ponto certo. Tempo real (delta), não contagem de quadros.
// Sem WebGL, createSilhouetteScene devolve null.

import * as THREE from 'three';
import { FIGURE_ASPECT, FIGURE_SRC, HEART, figureToUv } from './silhouetteFigure';

/** Altura da figura em relação ao quadro. */
const FIGURE_FILL = 0.94;

/** Onde a figura aparece dentro de um quadro w×h (px, origem no topo). */
export function figureRect(w: number, h: number) {
  let fh = h * FIGURE_FILL;
  let fw = fh * FIGURE_ASPECT;
  if (fw > w * 0.9) {
    fw = w * 0.9;
    fh = fw / FIGURE_ASPECT;
  }
  return { left: (w - fw) / 2, top: (h - fh) / 2, width: fw, height: fh };
}

const vertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy * 2.0, 0.0, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  precision highp float;
  varying vec2 vUv;          // uv do quadro inteiro (y para cima)
  uniform sampler2D uMap;
  uniform vec4 uFig;         // retângulo da figura no quadro (uv): x0, y0 (embaixo), largura, altura
  uniform vec2 uRes;         // px do quadro
  uniform vec2 uHeart;       // uv da imagem
  uniform vec2 uFocus;       // uv da imagem
  uniform float uFocusAmt;
  uniform float uTime;
  uniform float uBoil;
  uniform float uBeat;
  uniform float uForm;
  uniform vec3 uAccent;

  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
  }
  float fbm(vec2 p) {
    float v = 0.0, a = 0.5;
    mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
    for (int i = 0; i < 5; i++) { v += a * noise(p); p = m * p; a *= 0.5; }
    return v;
  }
  vec3 film(float x) { return 0.74 + 0.26 * cos(6.28318 * (vec3(0.0, 0.33, 0.67) + x)); }

  vec4 imgQ(vec2 q) {
    vec2 u = (q - uFig.xy) / uFig.zw;
    if (u.x < 0.0 || u.x > 1.0 || u.y < 0.0 || u.y > 1.0) return vec4(0.0);
    return texture2D(uMap, u);
  }
  float lum(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }

  void main() {
    vec2 q = vUv;
    vec2 px = 1.0 / uRes;
    vec2 asp = vec2(uRes.x / uRes.y, 1.0);
    float t = uTime;
    vec3 bg = vec3(0.024, 0.02, 0.024);
    vec2 hq = uFig.xy + uHeart * uFig.zw;

    // ---------- formação ----------
    float formed = 1.0, fedge = 0.0, n = 0.5;
    vec2 r = vec2(0.5);
    if (uForm < 1.0) {
      vec2 p = q * 1.6;
      vec2 w = vec2(fbm(p * 1.8 + vec2(0.0, t * 0.05)), fbm(p * 1.8 + vec2(5.2, 1.3) - t * 0.04));
      r = vec2(fbm(p * 2.2 + 3.5 * w + vec2(1.7, 9.2) + t * 0.06), fbm(p * 2.2 + 3.5 * w + vec2(8.3, 2.8) - t * 0.05));
      n = fbm(p * 2.6 + 3.0 * r);
      float depth = 0.12 + 0.75 * clamp(length((q - hq) * asp) * 1.3, 0.0, 1.0);
      float front = uForm * 1.4 - 0.2 - (n - 0.5) * 0.45;
      formed = smoothstep(depth - 0.14, depth + 0.14, front);
      fedge = 1.0 - abs(formed * 2.0 - 1.0);
      q += (r - 0.5) * 0.3 * (1.0 - formed) * (1.0 - formed);
    }

    // ---------- rasgos por faixa ----------
    float row = floor(q.y * 120.0);
    float tick = floor(t * 5.0);
    float tear = step(0.975, hash(vec2(row, tick)));
    q.x += (hash(vec2(row, tick + 7.0)) - 0.5) * 0.03 * tear;

    // batida: a região do coração incha
    vec2 dq = q - hq;
    float rr = length(dq * asp);
    q = hq + dq / (1.0 + uBeat * 0.03 * smoothstep(0.16, 0.0, rr));

    float split = 0.0015 * (1.0 + tear * 3.0);
    vec4 tex = imgQ(q);
    vec3 body = vec3(imgQ(q + vec2(split, 0.0)).r, tex.g, imgQ(q - vec2(split, 0.0)).b);
    float a = smoothstep(0.08, 0.6, tex.a);

    // vasos e contornos internos (passa-alta da própria imagem)
    float lAvg = 0.0;
    for (int k = 0; k < 6; k++) {
      float ang = float(k) * 1.0472;
      lAvg += lum(imgQ(q + vec2(cos(ang), sin(ang)) * px * 1.5).rgb);
    }
    lAvg /= 6.0;
    float detail = clamp((lum(tex.rgb) - lAvg) * 6.0, 0.0, 1.0) * a;

    vec3 col = mix(bg, body * 1.05, a);
    // pulso viaja do coração pelos vasos
    float travel = 0.5 + 0.5 * sin(rr * 46.0 - t * 5.0);
    col += uAccent * detail * (0.12 + 0.35 * uBeat + 0.18 * travel);
    // coração
    float heart = exp(-rr * 55.0);
    col += mix(uAccent, vec3(1.0, 0.85, 0.88), 0.4) * heart * (0.35 + 0.65 * uBeat) * a;
    // foco do slot: os vasos em volta acendem
    vec2 fq = uFig.xy + uFocus * uFig.zw;
    float focus = smoothstep(0.16, 0.0, length((q - fq) * asp)) * uFocusAmt;
    col += mix(uAccent, vec3(1.0), 0.25) * detail * focus * 1.6;
    col += uAccent * 0.08 * focus * a;

    // ---------- contorno em rabisco fervendo ----------
    float seed = uBoil;
    vec2 wob = (vec2(noise(q * 18.0 + seed), noise(q * 18.0 + seed + 17.0)) - 0.5) * 6.0 * px;
    vec2 sq = q + wob;
    float inside = step(0.4, imgQ(sq).a);
    float edge = 0.0;
    for (int k = 0; k < 8; k++) {
      float ang = float(k) * 0.785398;
      edge = max(edge, step(0.4, imgQ(sq + vec2(cos(ang), sin(ang)) * 2.6 * px).a));
    }
    edge *= 1.0 - inside;
    // segunda linha mais solta, deslocada
    vec2 wob2 = (vec2(noise(q * 9.0 + seed * 1.7), noise(q * 9.0 + seed * 1.7 + 31.0)) - 0.5) * 10.0 * px + vec2(3.0, -2.0) * px;
    float inside2 = step(0.4, imgQ(q + wob2).a);
    float edge2 = 0.0;
    for (int k = 0; k < 8; k++) {
      float ang = float(k) * 0.785398 + 0.39;
      edge2 = max(edge2, step(0.4, imgQ(q + wob2 + vec2(cos(ang), sin(ang)) * 2.0 * px).a));
    }
    edge2 *= 1.0 - inside2;
    float swapPatch = step(0.5, noise(q * 5.0 + seed * 0.71));
    vec3 neon = mix(uAccent, vec3(1.0), swapPatch * 0.85);
    float patchOn = smoothstep(0.35, 0.45, noise(q * 4.0 + vec2(seed * 0.37, seed * 0.21)));
    col = mix(col, neon, edge * 0.95);
    col = mix(col, mix(uAccent, vec3(1.0), 1.0 - swapPatch), edge2 * patchOn * 0.6 * (1.0 - edge));

    // ---------- linhas finas (camada dos olhos) ----------
    float lineRow = floor(gl_FragCoord.y / 7.0);
    float scan = step(0.86, fract(gl_FragCoord.y / 7.0));
    vec3 lineCol = hash(vec2(lineRow, 2.0)) > 0.8 ? vec3(1.0, 0.1, 0.2) : vec3(0.3, 1.0, 0.3);
    float lineOn = step(0.55, hash(vec2(lineRow, floor(t * 2.0))));
    col = mix(col, lineCol, scan * lineOn * 0.06);

    // vinheta
    col *= 0.5 + 0.5 * smoothstep(0.9, 0.35, length(vUv - 0.5));

    if (formed < 1.0) {
      float veins = smoothstep(0.6, 1.0, sin(n * 24.0 + r.x * 6.0) * 0.5 + 0.5);
      vec3 holo = mix(film(n * 1.4 + r.y * 0.8 + t * 0.04), uAccent, 0.18);
      vec3 fluid = bg + veins * vec3(0.62, 0.6, 0.7) * 0.25 * smoothstep(0.35, 0.8, n);
      vec3 outC = mix(fluid, holo * 0.8, fedge * 0.7);
      col = mix(outC, mix(col, col * 0.6 + holo * 0.6, (1.0 - formed) * 0.9), max(formed, 0.35 * fedge));
    }

    gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
  }
`;

export interface SilhouetteScene {
  /** Acende os vasos em volta do ponto do corpo (px da imagem), ou apaga (null). */
  setFocus: (point: { x: number; y: number } | null) => void;
  /** Refaz a formação (ao abrir o painel). */
  reform: () => void;
  destroy: () => void;
}

export function createSilhouetteScene(host: HTMLElement, opts: { accent?: string } = {}): SilhouetteScene | null {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: false, alpha: false });
  } catch {
    return null;
  }
  renderer.setClearColor(0x060506, 1);
  Object.assign(renderer.domElement.style, {
    position: 'absolute',
    inset: '0',
    width: '100%',
    height: '100%',
    display: 'block',
    opacity: '0',
    transition: 'opacity 0.5s ease-out',
  });
  host.appendChild(renderer.domElement);
  let shown = false;

  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const heart = figureToUv(HEART.x, HEART.y);
  const uniforms = {
    uMap: { value: null as THREE.Texture | null },
    uFig: { value: new THREE.Vector4(0, 0, 1, 1) },
    uRes: { value: new THREE.Vector2(1, 1) },
    uHeart: { value: new THREE.Vector2(heart[0], heart[1]) },
    uFocus: { value: new THREE.Vector2(-1, -1) },
    uFocusAmt: { value: 0 },
    uTime: { value: 0 },
    uBoil: { value: 0 },
    uBeat: { value: 0 },
    uForm: { value: 0 },
    uAccent: { value: new THREE.Color(opts.accent || '#ff1744') },
  };
  const material = new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader, depthTest: false });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material);
  mesh.frustumCulled = false;
  scene.add(mesh);

  const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  let disposed = false;
  let texture: THREE.Texture | null = null;
  let time = 0;
  let form = reduceMotion ? 1 : 0;
  let focusAmt = 0;
  let focusTarget = 0;
  let last = performance.now();
  let raf = 0;
  let visible = true;

  new THREE.TextureLoader().load(FIGURE_SRC, (tex) => {
    if (disposed) {
      tex.dispose();
      return;
    }
    tex.colorSpace = THREE.NoColorSpace;
    tex.minFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    texture = tex;
    uniforms.uMap.value = tex;
    form = reduceMotion ? 1 : 0;
  });

  const resize = () => {
    const w = host.clientWidth;
    const h = host.clientHeight;
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    renderer.setSize(w, h, false);
    const f = figureRect(w, h);
    // uv do quadro tem y para cima
    uniforms.uFig.value.set(f.left / w, 1 - (f.top + f.height) / h, f.width / w, f.height / h);
    uniforms.uRes.value.set(w, h);
  };
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(host);
  resize();

  const intersection = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
  });
  intersection.observe(host);

  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    if (!visible || !texture) {
      last = now;
      return;
    }
    const dt = Math.min(0.1, (now - last) / 1000);
    // entre as batidas, 30 quadros por segundo bastam; batida, formação e foco usam a taxa cheia
    const ciclo = ((time + dt) * 1.07) % 1;
    const calmo = form >= 1 && Math.abs(focusTarget - focusAmt) < 0.004 && ciclo > 0.4 && ciclo < 0.94;
    if (calmo && now - last < 1000 / 30 - 2) return;
    last = now;
    time += dt;
    form = Math.min(1, form + dt / 2.0);
    focusAmt += (focusTarget - focusAmt) * (1 - Math.exp(-dt * 6));
    // duas batidas por ciclo (~64 bpm)
    const cycle = (time * 1.07) % 1;
    const beat = Math.exp(-Math.pow((cycle - 0.08) * 22, 2)) + 0.6 * Math.exp(-Math.pow((cycle - 0.26) * 22, 2));
    uniforms.uTime.value = reduceMotion ? 0 : time;
    uniforms.uBoil.value = reduceMotion ? 0 : Math.floor(time * 8);
    uniforms.uBeat.value = reduceMotion ? 0.4 : beat;
    uniforms.uForm.value = form;
    uniforms.uFocusAmt.value = focusAmt;
    renderer.render(scene, camera);
    if (!shown) {
      shown = true;
      renderer.domElement.style.opacity = '1';
    }
  };
  raf = requestAnimationFrame(frame);

  return {
    setFocus(point) {
      if (!point) {
        focusTarget = 0;
        return;
      }
      const [u, v] = figureToUv(point.x, point.y);
      uniforms.uFocus.value.set(u, v);
      focusTarget = 1;
    },
    reform() {
      if (!reduceMotion) form = 0;
    },
    destroy() {
      disposed = true;
      cancelAnimationFrame(raf);
      resizeObserver.disconnect();
      intersection.disconnect();
      material.dispose();
      mesh.geometry.dispose();
      texture?.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    },
  };
}
