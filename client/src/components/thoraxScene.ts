// Reserva de Sanidade em three.js: a imagem do tórax do autor (public/insanity/torax.jpg,
// coração dentro da caixa torácica) é o fundo do quadro de insanidade, desenhada por um shader
// próprio, e os dados da reserva giram em 3D em volta do coração. Em teste: o olho no lugar do
// tórax (ver BACKGROUNDS logo abaixo; a pupila faz o papel do coração).
//
// Fundo (efeitos sobre a imagem, como no cérebro do perfil):
// - o coração bate (mais rápido a cada grau) e os vasos amarelos acendem no ritmo;
// - os rabiscos neon da própria imagem "fervem": a cada ~1/8 s ganham uma segunda linha
//   deslocada e trocam magenta ↔ limão em trechos (o "boil" do scribble-outline);
// - contorno em rabisco nas costelas (técnica do scribble-outline, feita no shader porque o
//   recorte vem da cor da imagem, não de uma malha);
// - camada de glitch dos olhos (2ª referência): linhas finas verdes/vermelhas, rasgos por faixa
//   e separação de cor (sem chuvisco de partículas, pedido do autor). Cresce com o grau de insanidade; o pavor puxa para o roxo;
// - ao abrir, a imagem se forma de um fluido escuro marmorizado por profundidade: o coração
//   primeiro, depois as costelas, com a frente em película iridescente e a imagem chegando
//   deformada (shader do holo-formation adaptado).
//
// Dados: um sólido por dado da reserva, escuro, com arestas em neon na cor do tamanho, num anel
// de frente para a câmera em volta do coração (cabe sempre no quadro e não se sobrepõe). Por cima,
// o ScribbleOutlinePass (skill scribble-outline) desenha o contorno fervendo dos dados. Dado novo
// cai girando; dado gasto some num clarão. Animações por tempo real (delta), não por quadro.
//
// Sem WebGL, createThoraxScene devolve null.

import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { DEFAULT_DIE_CONFIG, DIE_CONFIG, prepareDieGeometry } from '@/components/HoloDie';
import { ScribbleOutlinePass } from '@/components/ScribbleOutlinePass';

// Fundo do quadro. EM TESTE: o olho (public/insanity/olho.jpg) no lugar do tórax, com a cor tema
// da aba no verde-azulado do olho (index.css, :root[data-fundo-insanidade='olho']).
// Para voltar ao tórax (e ao rosa), troque ACTIVE_BACKGROUND para 'torax'. Para comparar sem mexer
// no código, abra a ficha com ?fundo=torax ou ?fundo=olho na URL.
// "heart" é o ponto que bate, recebe o toque, o destaque do menu do coração e os dados apostados
// (uv, y para baixo): no tórax, o coração (medido nos pixels vermelhos); no olho, a pupila (nos pretos).
// "orbit" é o caminho dos dados: centro (uv), meia-largura e meia-altura (fração do quadro, antes de
// encolher para caber), inclinação em graus (positivo = anti-horário) e cantos (0 = elipse; 1 = em ponta,
// como o contorno das pálpebras).
interface OrbitShape {
  center: { x: number; y: number };
  width: number;
  height: number;
  tilt: number;
  corner: number;
}
const BACKGROUNDS: Record<'torax' | 'olho', { image: string; heart: { x: number; y: number }; orbit: OrbitShape }> = {
  torax: {
    image: '/insanity/torax.jpg',
    heart: { x: 0.5, y: 0.515 },
    orbit: { center: { x: 0.5, y: 0.515 }, width: 0.36, height: 0.3, tilt: 0, corner: 0 },
  },
  olho: {
    image: '/insanity/olho.jpg',
    heart: { x: 0.535, y: 0.36 },
    // amêndoa como a abertura do olho na imagem: canto esquerdo (fora do quadro) mais alto que o direito,
    // a pupila na parte de cima, como a íris dentro das pálpebras. Cantos acima de ~1.3 viram bico e os
    // dados dos dois lados do canto se encostam
    orbit: { center: { x: 0.5, y: 0.45 }, width: 0.46, height: 0.32, tilt: -12, corner: 1.2 },
  },
};
type BackgroundName = keyof typeof BACKGROUNDS;
const ACTIVE_BACKGROUND: BackgroundName = 'olho';
const asked = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('fundo') : null;
/** Fundo em uso nesta página; o painel o põe em <html data-fundo-insanidade> para a cor tema seguir */
export const INSANITY_BACKGROUND: BackgroundName = asked && asked in BACKGROUNDS ? (asked as BackgroundName) : ACTIVE_BACKGROUND;
const LABEL_FONT = "'Cinzel', serif"; // mesma fonte do dado de insanidade (INSANITY_DIE_FONT)

export type ThoraxEffect = 'test' | 'force' | 'denied';

export interface ThoraxScene {
  setDice: (dice: Record<number, number>) => void;
  setGrade: (grade: number) => void; // 0–5
  setPavor: (active: boolean) => void;
  /** Modo de aposta: o anel para e cada toque num dado o marca/desmarca */
  setSelecting: (on: boolean) => void;
  /** Avisa a aposta atual (contagem por tamanho) sempre que a seleção muda */
  onSelectionChange: (cb: (bet: Record<number, number>) => void) => void;
  /** Toque no coração (fora do modo de aposta) */
  onHeartClick: (cb: () => void) => void;
  /** Menu do coração aberto: os dados saem voando para a tela e o fundo apaga em volta do coração */
  setMenu: (open: boolean) => void;
  /**
   * Animações de peso: 'test' (os dados apostados são puxados para o coração), 'force' (o
   * coração dispara e a nova reserva explode dele; também no teste sem reserva) e 'denied'
   * (tremida curta). onPeak no auge, onEnd no fim.
   */
  playEffect: (kind: ThoraxEffect, handlers?: { onPeak?: () => void; onEnd?: () => void }) => void;
  destroy: () => void;
}

// cor das arestas por tamanho de dado
// cor tema da insanidade: vem da variável --insanity do index.css (painel, menu do coração e o
// contorno em rabisco dos dados usam a mesma)
const FALLBACK_ACCENT = '#ff06ab';
const insanityAccent = () =>
  (typeof document !== 'undefined' && getComputedStyle(document.documentElement).getPropertyValue('--insanity').trim()) || FALLBACK_ACCENT;

// Em teste: todos os dados numa cor só, que segue o fundo (tórax, contorno em rabisco, rolos e janela do teste):
// com o tórax, amarelo neon #eaff00; com o olho, o vermelho da íris #e81838 (medido na imagem), par do
// verde-azulado da cor tema.
// Cores por tamanho de antes: d4 #c8ff3a, d6 #ff06ab, d8 #ff1744, d10 #3dfcff, d12 #ffb13d, d20 #f4f0ff
const DICE_COLOR = INSANITY_BACKGROUND === 'olho' ? '#e81838' : '#eaff00';
export const DIE_NEON: Record<number, string> = {
  4: DICE_COLOR,
  6: DICE_COLOR,
  8: DICE_COLOR,
  10: DICE_COLOR,
  12: DICE_COLOR,
  20: DICE_COLOR,
};

const vertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  uniform sampler2D uMap;
  uniform vec2 uRes;
  uniform vec2 uHeart;   // uv, y para cima
  uniform float uTime;
  uniform float uBoil;
  uniform float uBeat;
  uniform float uGlitch;
  uniform float uPavor;
  uniform float uForm;
  uniform float uMenu;
  uniform float uTension; // peso do teste: aperta, escurece, glitch
  uniform float uFlash;   // clarão vermelho-branco do auge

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

  vec3 img(vec2 uv) { return texture2D(uMap, clamp(uv, 0.001, 0.999)).rgb; }

  // classes de cor da própria imagem
  float heartOf(vec3 c) { return smoothstep(0.18, 0.35, c.r - max(c.g, c.b)) * smoothstep(0.45, 0.65, c.r); }
  float magentaOf(vec3 c) { return smoothstep(0.45, 0.65, min(c.r, c.b)) * smoothstep(0.45, 0.2, c.g); }
  float limeOf(vec3 c) { return smoothstep(0.5, 0.7, min(c.r, c.g)) * smoothstep(0.45, 0.2, c.b) * smoothstep(0.05, 0.2, c.g - c.b); }
  float boneOf(vec3 c) {
    float mx = max(c.r, max(c.g, c.b));
    float mn = min(c.r, min(c.g, c.b));
    float l = dot(c, vec3(0.299, 0.587, 0.114));
    return smoothstep(0.12, 0.04, mx - mn) * smoothstep(0.28, 0.42, l);
  }

  // batida: a região do coração cresce a partir do centro
  vec2 beatUv(vec2 uv) {
    vec2 d = uv - uHeart;
    float r = length(d * vec2(1.0, 0.9));
    float k = uBeat * 0.045 * smoothstep(0.2, 0.0, r);
    return uHeart + d / (1.0 + k);
  }

  void main() {
    vec2 uv = vUv;
    vec2 px = 1.0 / uRes;
    float g = min(1.0, uGlitch + uTension * 0.45 + uFlash * 0.6);
    float t = uTime;

    // ---------- formação (holo-formation): fluido marmorizado que se desfaz por profundidade ----------
    // o fluido (cinco fbm por pixel) só é calculado enquanto a formação acontece
    float formed = 1.0;
    float fedge = 0.0;
    float n = 0.5;
    vec2 r = vec2(0.5);
    if (uForm < 1.0) {
      vec2 p = uv * 1.6;
      vec2 q = vec2(fbm(p * 1.8 + vec2(0.0, t * 0.05)), fbm(p * 1.8 + vec2(5.2, 1.3) - t * 0.04));
      r = vec2(fbm(p * 2.2 + 3.5 * q + vec2(1.7, 9.2) + t * 0.06), fbm(p * 2.2 + 3.5 * q + vec2(8.3, 2.8) - t * 0.05));
      n = fbm(p * 2.6 + 3.0 * r);
      vec3 still = img(uv);
      float near = max(heartOf(still), boneOf(still) * 0.6);
      float far = clamp(length(uv - uHeart) * 1.5, 0.0, 1.0);
      float depth = mix(0.3 + 0.65 * far, 0.05 + 0.25 * far, near);
      float front = uForm * 1.4 - 0.2 - (n - 0.5) * 0.45;
      float band = mix(0.1, 0.2, near);
      formed = smoothstep(depth - band, depth + band, front);
      fedge = 1.0 - abs(formed * 2.0 - 1.0);
      uv += (r - 0.5) * 0.38 * (1.0 - formed) * (1.0 - formed);
    }

    // ---------- rasgos por faixa (glitch dos olhos) ----------
    float row = floor(uv.y * 110.0);
    float tick = floor(t * (4.0 + 10.0 * g));
    float tear = step(1.0 - (0.02 + 0.09 * g + 0.08 * uPavor), hash(vec2(row, tick)));
    uv.x += (hash(vec2(row, tick + 7.0)) - 0.5) * 0.035 * tear * (0.5 + g);

    vec2 buv = beatUv(uv);
    float split = (0.001 + 0.003 * g + 0.003 * uPavor) * (1.0 + tear * 2.0);
    vec3 col = vec3(img(buv + vec2(split, 0.0)).r, img(buv).g, img(buv - vec2(split, 0.0)).b);
    vec3 base = img(buv);

    // ---------- coração e vasos no ritmo ----------
    float heart = heartOf(base);
    col = mix(col, col * vec3(1.18, 0.92, 0.95) + vec3(0.16, 0.0, 0.03) * uBeat, heart);
    float lime = limeOf(base);
    float magenta = magentaOf(base);
    float dist = length(buv - uHeart);
    float travel = 0.5 + 0.5 * sin(dist * 40.0 - t * (5.0 + 3.0 * g));
    col += vec3(0.85, 1.0, 0.3) * lime * (0.12 + 0.35 * uBeat + 0.25 * travel) * 0.7;

    // ---------- rabiscos da imagem fervendo (boil do scribble-outline) ----------
    float seed = uBoil;
    vec2 wob = (vec2(noise(uv * 9.0 + seed), noise(uv * 9.0 + seed + 17.0)) - 0.5) * 7.0 * px;
    vec3 shifted = img(buv + wob + vec2(4.0, -3.0) * px);
    float neon2 = max(magentaOf(shifted), limeOf(shifted));
    float swapPatch = step(0.5, noise(uv * 5.0 + seed * 0.71));
    vec3 pink = vec3(1.0, 0.17, 0.84);
    vec3 limeC = vec3(0.82, 1.0, 0.18);
    // troca de cor em trechos a cada fervura
    col = mix(col, mix(col, limeC, swapPatch), magenta * 0.85);
    // segunda linha deslocada, mais solta e fraca
    col = mix(col, mix(pink, limeC, swapPatch), neon2 * (1.0 - max(magenta, lime)) * 0.55);

    // ---------- contorno em rabisco nas costelas (scribble-outline no shader) ----------
    vec2 suv = buv + (vec2(noise(uv * 9.0 + seed * 1.3), noise(uv * 9.0 + seed * 1.3 + 31.0)) - 0.5) * 6.0 * px;
    float b0 = boneOf(img(suv));
    float edge = 0.0;
    for (int k = 0; k < 8; k++) {
      float ang = float(k) * 0.785398;
      vec2 o = vec2(cos(ang), sin(ang)) * 2.2 * px;
      edge = max(edge, boneOf(img(suv + o)) * (1.0 - b0));
    }
    edge = smoothstep(0.35, 0.8, edge);
    float patchOn = smoothstep(0.62 - 0.25 * g, 0.7 - 0.25 * g, noise(uv * 4.0 + vec2(seed * 0.37, seed * 0.21)));
    col = mix(col, vec3(1.0), edge * patchOn * 0.35);
    // hachura diagonal fina dentro dos ossos, deslizando devagar
    float hatch = step(0.86, fract((gl_FragCoord.x + gl_FragCoord.y) / 9.0 + t * 0.25)) * boneOf(base);
    col = mix(col, col * 0.78, hatch * 0.5);

    // ---------- camada dos olhos: linhas ----------
    float lineRow = floor(gl_FragCoord.y / 7.0);
    float scan = step(0.86, fract(gl_FragCoord.y / 7.0));
    vec3 lineCol = hash(vec2(lineRow, 2.0)) > 0.8 ? vec3(1.0, 0.1, 0.2) : vec3(0.3, 1.0, 0.3);
    float lineOn = step(0.55 - 0.3 * g, hash(vec2(lineRow, floor(t * 2.0))));
    col = mix(col, lineCol, scan * lineOn * (0.05 + 0.1 * g + 0.08 * uPavor));

    // pavor: puxa para o roxo do tema
    vec3 pavorC = vec3(0.553, 0.49, 0.792);
    col = mix(col, vec3(dot(col, vec3(0.33))) * pavorC * 1.6, uPavor * 0.45);

    // menu do coração: tudo apaga menos o coração, que fica em destaque
    float heartZone = smoothstep(0.2, 0.07, length((buv - uHeart) * vec2(1.0, 0.85)));
    col = mix(col, col * (0.18 + 0.9 * heartZone) + vec3(0.25, 0.0, 0.12) * heartZone * uBeat, uMenu);

    // peso: o quadro aperta em volta do coração
    col *= mix(1.0, 0.25 + 0.75 * smoothstep(0.62, 0.12, length(buv - uHeart)), uTension * 0.85);
    // clarão do auge: branco no coração, vermelho no resto
    float nearHeart = smoothstep(0.45, 0.0, length(buv - uHeart));
    col += uFlash * (vec3(1.0, 0.08, 0.3) * 0.55 + vec3(1.0, 0.75, 0.85) * nearHeart * 0.9);

    // vinheta
    col *= 0.45 + 0.55 * smoothstep(0.85, 0.35, length(vUv - 0.5));

    // ---------- composição da formação ----------
    if (formed >= 1.0) {
      gl_FragColor = vec4(pow(max(col, 0.0), vec3(2.2)), 1.0);
      return;
    }
    float veins = smoothstep(0.6, 1.0, sin(n * 24.0 + r.x * 6.0) * 0.5 + 0.5);
    vec3 holo = mix(film(n * 1.4 + r.y * 0.8 + t * 0.04), vec3(1.0, 0.09, 0.27), 0.12);
    vec3 ink = vec3(0.03, 0.025, 0.04);
    vec3 fluid = ink + veins * vec3(0.62, 0.6, 0.7) * 0.3 * smoothstep(0.35, 0.8, n);
    fluid = mix(fluid, holo * 0.75, smoothstep(0.7, 0.95, n) * 0.22);
    vec3 imageColor = mix(col, col * 0.6 + holo * 0.7, (1.0 - formed) * 0.9);
    vec3 outC = mix(fluid, holo, fedge * 0.7);
    outC = mix(outC, imageColor, max(formed, 0.35 * fedge));

    // a textura vem em sRGB e o OutputPass codifica de novo: volta para linear
    gl_FragColor = vec4(pow(max(outC, 0.0), vec3(2.2)), 1.0);
  }
`;

interface DieObject {
  id: number;
  sides: number;
  group: THREE.Group;
  body: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  lines: THREE.LineSegments<THREE.EdgesGeometry, THREE.LineBasicMaterial>;
  glow: THREE.LineSegments<THREE.EdgesGeometry, THREE.LineBasicMaterial>;
  label: THREE.Sprite;
  state: 'in' | 'idle' | 'out';
  t: number; // tempo no estado
  angle: number; // ângulo atual no anel
  spin: THREE.Vector3;
  phase: number;
  selected: boolean;
  absorb: number; // 0–1: puxado para dentro do coração na aposta
  absorbedAt: number;
  fromHeart: boolean; // nasce do coração (forçar o limite) em vez de cair de cima
  sel: number; // 0–1 suavizado (destaque de selecionado)
  hover: number; // 0–1 suavizado
}

const GRADE_BPM = [58, 68, 80, 94, 110, 132];

export function createThoraxScene(host: HTMLElement, opts: { onShown?: () => void } = {}): ThoraxScene | null {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
  } catch {
    return null;
  }
  renderer.setClearColor(0x060506, 1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  host.appendChild(renderer.domElement);
  // nasce transparente e aparece sobre a prévia do painel (.chest-loading) no primeiro quadro
  Object.assign(renderer.domElement.style, { width: '100%', height: '100%', display: 'block', opacity: '0', transition: 'opacity 0.5s ease-out' });
  let shown = false;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  const camZ = 6;
  const RING_Z = 1.2; // o anel de dados fica um pouco à frente do fundo
  camera.position.set(0, 0, camZ);

  // ---------- fundo ----------
  const { image: backgroundImage, heart: HEART_CENTER, orbit: ORBIT } = BACKGROUNDS[INSANITY_BACKGROUND];
  // caminho dos dados, amostrado uma vez em unidades de "view" (ver o laço): os dados andam por
  // distância percorrida, não por ângulo, para ficarem espaçados por igual mesmo perto dos cantos em ponta
  const orbitPath = (() => {
    const N = 192;
    const cos = Math.cos(THREE.MathUtils.degToRad(ORBIT.tilt));
    const sin = Math.sin(THREE.MathUtils.degToRad(ORBIT.tilt));
    const xs: number[] = [];
    const ys: number[] = [];
    const along: number[] = [0];
    for (let i = 0; i < N; i++) {
      const t = (i / N) * Math.PI * 2;
      const s = Math.sin(t);
      const x0 = ORBIT.width * Math.cos(t);
      const y0 = ORBIT.height * s * Math.pow(Math.abs(s), ORBIT.corner);
      xs.push(x0 * cos - y0 * sin);
      ys.push(x0 * sin + y0 * cos);
      if (i > 0) along.push(along[i - 1] + Math.hypot(xs[i] - xs[i - 1], ys[i] - ys[i - 1]));
    }
    const length = along[N - 1] + Math.hypot(xs[0] - xs[N - 1], ys[0] - ys[N - 1]);
    along.push(length);
    return { N, xs, ys, along, length, minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys) };
  })();
  // ponto do caminho no parâmetro "angle" (uma volta = 2π), na escala dada
  const orbitAt = (angle: number, scale: number, out: THREE.Vector3) => {
    const { N, xs, ys, along, length } = orbitPath;
    const u = (((angle / (Math.PI * 2)) % 1) + 1) % 1 * length;
    let lo = 0;
    let hi = N;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (along[mid] <= u) lo = mid;
      else hi = mid;
    }
    const f = (u - along[lo]) / Math.max(1e-9, along[lo + 1] - along[lo]);
    const next = (lo + 1) % N;
    return out.set((xs[lo] + (xs[next] - xs[lo]) * f) * scale, (ys[lo] + (ys[next] - ys[lo]) * f) * scale, 0);
  };
  // valores crus em sRGB: o shader classifica as cores da imagem como elas aparecem
  const colorTex = new THREE.TextureLoader().load(backgroundImage);
  colorTex.colorSpace = THREE.NoColorSpace;
  colorTex.minFilter = THREE.LinearFilter;
  colorTex.generateMipmaps = false;
  const uniforms = {
    uMap: { value: colorTex },
    uRes: { value: new THREE.Vector2(1, 1) },
    uHeart: { value: new THREE.Vector2(HEART_CENTER.x, 1 - HEART_CENTER.y) },
    uTime: { value: 0 },
    uBoil: { value: 0 },
    uBeat: { value: 0 },
    uGlitch: { value: 0 },
    uPavor: { value: 0 },
    uForm: { value: 0 },
    uMenu: { value: 0 },
    uTension: { value: 0 },
    uFlash: { value: 0 },
  };
  const bgMaterial = new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader, depthWrite: false });
  const bg = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), bgMaterial);
  bg.renderOrder = -1;
  scene.add(bg);

  // contorno em rabisco na cor dos dados (em teste: amarelo neon); antes seguia a cor tema, insanityAccent()
  const OUTLINE_ACCENT = new THREE.Color(DICE_COLOR).convertLinearToSRGB();
  // ---------- pós: contorno em rabisco nos dados (skill scribble-outline) ----------
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const outputPass = new OutputPass();
  composer.addPass(outputPass);
  const outline = new ScribbleOutlinePass(scene, camera, {
    // o passe roda depois do OutputPass: a cor vai em valores de tela (sRGB)
    color: OUTLINE_ACCENT,
    thickness: 1.8,
    wobble: 4,
    secondStroke: 0.5,
    hatch: 0.1,
    hatchSpacing: 6,
  });
  outline.strength = 1;
  composer.addPass(outline);

  // ---------- luz: ambiente fria + coração vermelho que pulsa ----------
  scene.add(new THREE.AmbientLight(0x8a7f99, 0.6));
  const key = new THREE.DirectionalLight(0xffffff, 0.55);
  key.position.set(-2, 3, 4);
  scene.add(key);
  const heartLight = new THREE.PointLight(0xff2a44, 6, 6, 1.6);
  scene.add(heartLight);

  // ---------- dados ----------
  const geometries = new Map<number, { body: THREE.BufferGeometry; edges: THREE.EdgesGeometry; radius: number }>();
  const geometryFor = (sides: number) => {
    let g = geometries.get(sides);
    if (!g) {
      const { geometry } = prepareDieGeometry(sides, DIE_CONFIG[sides] ?? DEFAULT_DIE_CONFIG);
      geometry.computeVertexNormals();
      // até onde o sólido chega a partir do centro, girando de qualquer jeito (o anel usa para caber no quadro)
      const pos = geometry.getAttribute('position');
      let radius = 0;
      for (let i = 0; i < pos.count; i++) radius = Math.max(radius, Math.hypot(pos.getX(i), pos.getY(i), pos.getZ(i)));
      g = { body: geometry, edges: new THREE.EdgesGeometry(geometry, 12), radius };
      geometries.set(sides, g);
    }
    return g;
  };
  const ring = new THREE.Group();
  scene.add(ring);
  const dice: DieObject[] = [];
  let nextId = 1;

  // número dentro do dado: o tamanho (4, 6, 8…), na cor do neon, sempre de frente para a câmera
  const labelTextures = new Map<number, THREE.CanvasTexture>();
  const drawDieLabel = (canvas: HTMLCanvasElement, sides: number) => {
    const ctx = canvas.getContext('2d')!;
    const text = String(sides);
    ctx.clearRect(0, 0, 256, 256);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `700 ${text.length > 1 ? 150 : 180}px ${LABEL_FONT}`;
    ctx.lineJoin = 'round';
    ctx.lineWidth = 26;
    ctx.strokeStyle = '#000000';
    ctx.strokeText(text, 128, 140);
    ctx.shadowColor = DIE_NEON[sides] ?? '#ffffff';
    ctx.shadowBlur = 24;
    ctx.fillStyle = DIE_NEON[sides] ?? '#ffffff';
    ctx.fillText(text, 128, 140);
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.fillText(text, 128, 140);
  };
  const labelFor = (sides: number) => {
    let tex = labelTextures.get(sides);
    if (!tex) {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 256;
      drawDieLabel(canvas, sides);
      const created = new THREE.CanvasTexture(canvas);
      created.colorSpace = THREE.SRGBColorSpace;
      // redesenha quando a fonte carregar (senão fica a substituta)
      document.fonts
        ?.load(`700 150px ${LABEL_FONT}`)
        .then(() => {
          drawDieLabel(canvas, sides);
          created.needsUpdate = true;
        })
        .catch(() => {});
      labelTextures.set(sides, created);
      tex = created;
    }
    return tex;
  };

  const makeDie = (sides: number): DieObject => {
    const g = geometryFor(sides);
    const neon = new THREE.Color(DIE_NEON[sides] ?? '#ffffff');
    const body = new THREE.Mesh(
      g.body,
      new THREE.MeshStandardMaterial({
        color: 0x060406,
        roughness: 0.4,
        metalness: 0.5,
        emissive: neon.clone().multiplyScalar(0.01),
        transparent: true,
        opacity: 0.92,
        flatShading: true,
      }),
    );
    const lines = new THREE.LineSegments(g.edges, new THREE.LineBasicMaterial({ color: neon, transparent: true }));
    const glow = new THREE.LineSegments(
      g.edges,
      new THREE.LineBasicMaterial({ color: neon, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    glow.scale.setScalar(1.06);
    const label = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: labelFor(sides), transparent: true, depthTest: false, depthWrite: false }),
    );
    label.scale.setScalar(sides === 4 ? 0.95 : 1.15);
    label.renderOrder = 5;
    const group = new THREE.Group();
    group.add(body, lines, glow, label);
    group.scale.setScalar(0.001);
    ring.add(group);
    return {
      id: nextId++,
      sides,
      group,
      body,
      lines,
      glow,
      label,
      state: 'in',
      t: 0,
      angle: Math.random() * Math.PI * 2,
      spin: new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(),
      phase: Math.random() * Math.PI * 2,
      selected: false,
      absorb: 0,
      absorbedAt: 0,
      fromHeart: time < spawnFromHeartUntil,
      sel: 0,
      hover: 0,
    };
  };

  const setDice = (wanted: Record<number, number>) => {
    const want = new Map<number, number>();
    for (const [s, n] of Object.entries(wanted)) if (Number(n) > 0) want.set(Number(s), Math.floor(Number(n)));
    const alive = dice.filter((d) => d.state !== 'out');
    const sizes = Array.from(new Set(Array.from(want.keys()).concat(alive.map((d) => d.sides))));
    for (const sides of sizes) {
      const have = alive.filter((d) => d.sides === sides);
      const need = want.get(sides) ?? 0;
      // gastos: os últimos daquele tamanho saem
      // gastos: os selecionados saem primeiro (são os apostados), depois os últimos
      const spentFirst = (d: DieObject) => Number(d.selected || d.absorb > 0);
      have.sort((a, b) => spentFirst(a) - spentFirst(b));
      for (let k = need; k < have.length; k++) {
        have[k].state = 'out';
        // o que já foi engolido pelo coração não precisa do clarão de saída
        have[k].t = have[k].absorb >= 1 ? 0.55 : 0;
        have[k].selected = false;
      }
      for (let k = have.length; k < need; k++) dice.push(makeDie(sides));
    }
  };

  let grade = 0;
  let gradeTarget = 0;
  let pavor = 0;
  let pavorTarget = 0;

  // ---------- tamanho ----------
  let viewW = 1;
  let viewH = 1;
  const resize = () => {
    const w = host.clientWidth;
    const h = host.clientHeight;
    if (!w || !h) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    composer.setPixelRatio(dpr);
    composer.setSize(w, h);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    viewH = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camZ;
    viewW = viewH * camera.aspect;
    // o fundo (quadrado) cobre o quadro inteiro, como object-fit: cover
    const side = Math.max(viewW, viewH) * 1.06;
    bg.scale.set(side, side, 1);
    uniforms.uRes.value.set(w * dpr, h * dpr);
  };
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(host);
  resize();

  // ---------- ponteiro: o anel inclina ----------
  const tilt = { x: 0, y: 0, tx: 0, ty: 0 };
  // ---------- seleção dos dados (aposta) ----------
  let selecting = false;
  let clearSelectionAt = 0;
  let menuOpen = false;
  // ---------- animações de peso ----------
  let fx: { kind: ThoraxEffect; t: number; peaked: boolean; onPeak?: () => void; onEnd?: () => void } | null = null;
  let tension = 0;
  let flash = 0;
  let shake = 0;
  let zoom = 0;
  let spawnFromHeartUntil = 0;
  const FX_TIME: Record<ThoraxEffect, { peak: number; end: number }> = {
    test: { peak: 1.35, end: 1.6 },
    force: { peak: 1.2, end: 2.4 },
    denied: { peak: 0, end: 0.45 },
  };
  let menuT = 0; // 0–1 suavizado
  let heartCb: (() => void) | null = null;
  let selectionCb: ((bet: Record<number, number>) => void) | null = null;
  let hovered: DieObject | null = null;
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const emitSelection = () => {
    const bet: Record<number, number> = {};
    for (const d of dice) if (d.selected && d.state !== 'out') bet[d.sides] = (bet[d.sides] ?? 0) + 1;
    selectionCb?.(bet);
  };
  const pick = (e: PointerEvent): DieObject | null => {
    const rect = host.getBoundingClientRect();
    ndc.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -(((e.clientY - rect.top) / rect.height) * 2 - 1));
    raycaster.setFromCamera(ndc, camera);
    const alive = dice.filter((d) => d.state !== 'out');
    const hit = raycaster.intersectObjects(alive.map((d) => d.body), false)[0];
    if (hit) return alive.find((d) => d.body === hit.object) ?? null;
    // dedo/mouse perto do dado também conta (alvo de toque maior que o sólido)
    let best: DieObject | null = null;
    let bestDist = Infinity;
    const p = new THREE.Vector3();
    for (const d of alive) {
      d.group.getWorldPosition(p).project(camera);
      const dist = Math.hypot((p.x - ndc.x) * rect.width, (p.y - ndc.y) * rect.height) / 2;
      if (dist < bestDist) {
        bestDist = dist;
        best = d;
      }
    }
    return bestDist < 26 ? best : null;
  };

  let downAt: { x: number; y: number } | null = null;
  const onPointer = (e: PointerEvent) => {
    const rect = host.getBoundingClientRect();
    tilt.tx = ((e.clientY - rect.top) / rect.height - 0.5) * 0.5;
    tilt.ty = ((e.clientX - rect.left) / rect.width - 0.5) * 0.6;
    hovered = selecting && e.pointerType === 'mouse' ? pick(e) : null;
    const heartHover = !selecting && !menuOpen && e.pointerType === 'mouse' && overHeart(e) && !pick(e);
    host.style.cursor = hovered || heartHover ? 'pointer' : '';
  };
  const onDown = (e: PointerEvent) => {
    downAt = { x: e.clientX, y: e.clientY };
  };
  // o coração na tela (px, relativos ao quadro) e o raio de toque
  const heartOnScreen = () => {
    const rect = host.getBoundingClientRect();
    const p = new THREE.Vector3((HEART_CENTER.x - 0.5) * bg.scale.x, (0.5 - HEART_CENTER.y) * bg.scale.x, 0).project(camera);
    return { x: (p.x * 0.5 + 0.5) * rect.width, y: (0.5 - p.y * 0.5) * rect.height, r: Math.min(rect.width, rect.height) * 0.13 };
  };
  const overHeart = (e: PointerEvent) => {
    const rect = host.getBoundingClientRect();
    const h = heartOnScreen();
    return Math.hypot(e.clientX - rect.left - h.x, e.clientY - rect.top - h.y) < h.r;
  };
  const onUp = (e: PointerEvent) => {
    const start = downAt;
    downAt = null;
    if (!start || Math.hypot(e.clientX - start.x, e.clientY - start.y) > 10) return;
    if (!selecting) {
      if (!menuOpen && overHeart(e) && !pick(e)) heartCb?.();
      return;
    }
    const d = pick(e);
    if (!d || d.state === 'in') return;
    d.selected = !d.selected;
    emitSelection();
  };
  const onLeave = () => {
    tilt.tx = 0;
    tilt.ty = 0;
    hovered = null;
    host.style.cursor = '';
  };
  host.addEventListener('pointermove', onPointer);
  host.addEventListener('pointerdown', onDown);
  host.addEventListener('pointerup', onUp);
  host.addEventListener('pointerleave', onLeave);

  let visible = true;
  const intersection = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
  });
  intersection.observe(host);

  const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  let time = 0;
  let orbitClock = 0;
  let orbitSpeed = 0.18;
  let beatClock = 0;
  let form = reduceMotion ? 1 : 0;
  let last = performance.now();
  let raf = 0;
  const tmp = new THREE.Vector3();

  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    if (!visible) {
      last = now;
      return;
    }
    // em calma (dados só orbitando), 30 quadros por segundo bastam; escolha, efeito, menu, mouse e
    // dado chegando ou saindo usam a taxa cheia
    const calmo =
      shown && form >= 1 && !fx && !selecting && !hovered && flash < 0.02 && shake < 0.02 && tension < 0.02 && zoom < 0.002 &&
      Math.abs(menuT - (menuOpen ? 1 : 0)) < 0.01 &&
      Math.abs(tilt.tx - tilt.x) < 0.004 && Math.abs(tilt.ty - tilt.y) < 0.004 &&
      dice.every((d) => d.state === 'idle' && d.absorb === 0 && d.sel < 0.02);
    if (calmo && now - last < 1000 / 30 - 2) return;
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    time += dt;
    const ease = (rate: number) => 1 - Math.exp(-rate * dt);
    grade += (gradeTarget - grade) * ease(2);
    pavor += (pavorTarget - pavor) * ease(3);
    form = Math.min(1, form + dt / 1.5);

    // linha do tempo da animação de peso
    let tensionT = 0;
    let zoomT = 0;
    let bpmExtra = 0;
    if (fx) {
      fx.t += dt;
      const t = fx.t;
      const { peak, end } = FX_TIME[fx.kind];
      const up = (a: number, b: number) => THREE.MathUtils.smoothstep(t, a, b);
      if (fx.kind === 'test') {
        tensionT = t < peak ? up(0, peak) : 1 - up(peak, end + 0.3);
        zoomT = tensionT * 0.22;
        bpmExtra = 95 * tensionT;
        shake = Math.max(shake, tensionT * tensionT * 0.35);
        // os apostados são puxados para dentro do coração
        for (const d of dice) {
          if (d.selected && d.state === 'idle' && t < peak) {
            d.absorb = Math.max(d.absorb, THREE.MathUtils.clamp((t - 0.25) / (peak - 0.25), 0, 1));
            d.absorbedAt = time;
          }
        }
      } else if (fx.kind === 'force') {
        tensionT = t < peak ? up(0, peak) : 1 - up(peak, end);
        zoomT = tensionT * 0.16;
        bpmExtra = 130 * tensionT;
        shake = Math.max(shake, t < peak ? up(0.2, peak) * 0.9 : 0);
      }
      if (!fx.peaked && t >= peak) {
        fx.peaked = true;
        if (fx.kind === 'denied') {
          shake = 0.5;
          flash = Math.max(flash, 0.3);
        } else {
          flash = 1;
          shake = fx.kind === 'test' ? 0.6 : 1.1;
          beatClock = Math.ceil(beatClock); // uma batida forte bem no auge
          if (fx.kind === 'test') for (const d of dice) if (d.absorb > 0) d.absorb = 1; // engolidos
          if (fx.kind === 'force') spawnFromHeartUntil = time + 0.6;
        }
        fx.onPeak?.();
      }
      if (t >= end) {
        if (fx.kind === 'test') dice.forEach((d) => (d.selected = false));
        const done = fx.onEnd;
        fx = null;
        done?.();
      }
    }
    tension += (tensionT - tension) * ease(8);
    zoom += (zoomT - zoom) * ease(5);
    flash *= Math.exp(-dt * 3.2);
    shake *= Math.exp(-dt * 3);

    // batida em dois tempos (tum-tum), mais rápida com o grau e com o pavor
    const bpm = GRADE_BPM[Math.round(Math.min(5, Math.max(0, grade)))] + pavor * 25 + bpmExtra;
    beatClock += (dt * bpm) / 60;
    const ph = beatClock % 1;
    const beat = reduceMotion
      ? 0
      : (Math.exp(-ph * 9) + 0.6 * Math.exp(-Math.max(0, ph - 0.2) * 11) * (ph > 0.2 ? 1 : 0)) * (1 + tension * 0.9);

    uniforms.uTime.value = reduceMotion ? 0 : time;
    uniforms.uBoil.value = reduceMotion ? 0 : Math.floor(time * 8);
    uniforms.uBeat.value = beat;
    uniforms.uGlitch.value = Math.min(1, grade / 5 + 0.05);
    uniforms.uPavor.value = pavor;
    uniforms.uForm.value = form;
    menuT += ((menuOpen ? 1 : 0) - menuT) * ease(menuOpen ? 3.2 : 4);
    uniforms.uMenu.value = menuT;
    uniforms.uTension.value = tension;
    uniforms.uFlash.value = Math.min(1, flash);

    // posição do coração no mundo (o fundo é quadrado e centrado)
    const side = bg.scale.x;
    const heartX = (HEART_CENTER.x - 0.5) * side;
    const heartY = (0.5 - HEART_CENTER.y) * side;
    heartLight.position.set(heartX, heartY, 0.9);
    heartLight.intensity = 2.5 + beat * 9 + flash * 14;

    // câmera: chega perto do coração com o peso e treme no auge
    const jx = (Math.random() - 0.5) * shake * 0.14;
    const jy = (Math.random() - 0.5) * shake * 0.14;
    camera.position.set(heartX * zoom * 1.4 + jx, heartY * zoom * 1.4 + jy, camZ * (1 - zoom));

    tilt.x += (tilt.tx - tilt.x) * ease(5);
    tilt.y += (tilt.ty - tilt.y) * ease(5);
    // o anel fica mais perto da câmera: o centro dele é puxado na proporção da distância para
    // cair em cima do coração na tela (senão, com o coração fora do meio, como a pupila do olho, ele escorregava)
    const ringDepth = (camZ - RING_Z) / camZ;
    ring.position.set(heartX * ringDepth, heartY * ringDepth, RING_Z);
    ring.rotation.set(tilt.x * 0.4, tilt.y * 0.4, 0);

    // anel de frente para a câmera: cabe sempre no quadro e o espaço entre os lugares
    // não deixa dado cobrir dado (dados menores quando há muitos)
    const alive = dice.filter((d) => d.state !== 'out').sort((a, b) => a.sides - b.sides || a.id - b.id);
    const n = Math.max(1, alive.length);
    const view = Math.min(viewW, viewH) * 0.82; // o anel fica um pouco mais perto da câmera
    // o caminho tem centro próprio (no olho, a abertura das pálpebras), medido a partir do coração
    const orbitX = (ORBIT.center.x - HEART_CENTER.x) * side * ringDepth;
    const orbitY = (HEART_CENTER.y - ORBIT.center.y) * side * ringDepth;
    let size = Math.min(view * 0.075, ((orbitPath.length * view) / n) * 0.3);
    // o caminho encolhe por igual (mantendo o formato) até cada dado (raio do sólido, balanço e uma folga
    // para o contorno em rabisco) ficar dentro do quadro; o escolhido vem à frente. Com o tórax a conta dá
    // o anel de sempre.
    const dieRadius = alive.reduce((m, d) => Math.max(m, geometryFor(d.sides).radius), 1);
    const reach = size * (dieRadius + 0.25) + view * 0.01;
    const fit = (camZ - RING_Z - size * 0.8) / camZ;
    const roomX = (viewW / 2) * fit - reach;
    const roomY = (viewH / 2) * fit - reach;
    const ox = ring.position.x + orbitX;
    const oy = ring.position.y + orbitY;
    const orbitScale =
      view *
      THREE.MathUtils.clamp(
        Math.min(
          (roomX - ox) / (orbitPath.maxX * view),
          (roomX + ox) / (-orbitPath.minX * view),
          (roomY - oy) / (orbitPath.maxY * view),
          (roomY + oy) / (-orbitPath.minY * view),
        ),
        0.25,
        1,
      );
    size = Math.min(size, ((orbitPath.length * orbitScale) / n) * 0.3);
    if (!selecting && clearSelectionAt && time > clearSelectionAt) {
      clearSelectionAt = 0;
      dice.forEach((d) => (d.selected = false));
    }
    // o anel para enquanto o jogador escolhe os dados
    orbitSpeed += ((selecting || reduceMotion ? 0 : 0.18) - orbitSpeed) * ease(4);
    orbitClock += dt * orbitSpeed;
    const orbit = orbitClock;
    alive.forEach((d, i) => {
      const targetAngle = orbit + (i / n) * Math.PI * 2;
      // menor caminho até o lugar no anel
      let delta = targetAngle - d.angle;
      delta = Math.atan2(Math.sin(delta), Math.cos(delta));
      d.angle += delta * ease(3);
    });

    for (let k = dice.length - 1; k >= 0; k--) {
      const d = dice[k];
      d.t += dt;
      const bob = reduceMotion ? 0 : Math.sin(time * 1.4 + d.phase) * size * 0.25;
      orbitAt(d.angle, orbitScale, tmp);
      tmp.x += orbitX;
      tmp.y += orbitY + bob;
      // menu do coração: os dados voam para fora, em direção à tela (cada um com seu atraso)
      const fly = THREE.MathUtils.clamp(menuT * 1.4 - (d.phase / (Math.PI * 2)) * 0.4, 0, 1);
      const flyE = fly * fly;
      tmp.x *= 1 + flyE * 2.4;
      tmp.y *= 1 + flyE * 2.4;
      tmp.z += flyE * 3.2;
      let scale = 1;
      if (d.state === 'in') {
        // cai de cima girando, com um clarão das arestas
        const p = Math.min(1, d.t / 0.9);
        const e = 1 - Math.pow(1 - p, 3);
        if (d.fromHeart) {
          // explode do coração para o anel, maior no caminho
          tmp.multiplyScalar(e);
          tmp.z += (1 - e) * 0.8;
          scale = e * (1 + Math.sin(p * Math.PI) * 0.6);
        } else {
          tmp.y += (1 - e) * viewH * 0.7;
          scale = e;
        }
        d.lines.material.color.set(DIE_NEON[d.sides] ?? '#fff').lerp(new THREE.Color('#ffffff'), 1 - p);
        d.glow.material.opacity = 0.35 + (1 - p) * 0.6;
        if (p >= 1) {
          d.state = 'idle';
          d.t = 0;
        }
      } else if (d.state === 'out') {
        // gasto: clarão branco, encolhe girando e some
        const p = Math.min(1, d.t / 0.55);
        scale = 1 + Math.sin(p * Math.PI) * 0.35 - p * p;
        d.lines.material.color.set('#ffffff');
        d.glow.material.opacity = 0.9 * (1 - p);
        d.body.material.opacity = 0.92 * (1 - p);
        d.lines.material.opacity = 1 - p;
        d.label.material.opacity = 1 - p;
        if (p >= 1) {
          ring.remove(d.group);
          d.body.material.dispose();
          d.label.material.dispose();
          d.lines.material.dispose();
          d.glow.material.dispose();
          dice.splice(k, 1);
          continue;
        }
      } else {
        // selecionado: vem para a frente, cresce e acende em branco; os outros apagam um pouco
        d.sel += ((d.selected ? 1 : 0) - d.sel) * ease(10);
        d.hover += ((d === hovered ? 1 : 0) - d.hover) * ease(12);
        const dim = selecting ? 1 - d.sel : 0;
        d.lines.material.color.set(DIE_NEON[d.sides] ?? '#fff').lerp(new THREE.Color('#ffffff'), d.sel);
        d.glow.material.opacity = 0.25 + beat * 0.35 + d.sel * 0.6;
        d.body.material.opacity = 0.92 - dim * 0.35;
        d.lines.material.opacity = 1 - dim * 0.45;
        d.label.material.opacity = 1 - dim * 0.5;
        // escolhido vem um pouco à frente, sem crescer a ponto de cobrir o vizinho
        tmp.z += d.sel * size * 0.8;
        scale = 1 + d.sel * 0.12 + d.hover * 0.1;
        if (d.absorb > 0) {
          // aposta: vai para dentro do coração, encolhendo e acendendo
          if (!fx && time - d.absorbedAt > 5) d.absorb = 0; // a aposta não saiu: devolve o dado
          const a = d.absorb * d.absorb;
          tmp.multiplyScalar(1 - a);
          tmp.z = tmp.z * (1 - a) + a * 0.2;
          scale *= 1 + Math.sin(d.absorb * Math.PI) * 0.4 - a * 0.95;
          d.glow.material.opacity = 0.6 + d.absorb * 0.4;
        }
      }
      d.group.position.lerp(tmp, d.state === 'in' || d.absorb > 0 ? 1 : ease(6));
      d.group.visible = fly < 0.98 && d.absorb < 1;
      d.group.scale.setScalar(Math.max(0.001, size * scale));
      const spinRate = d.state === 'out' ? 9 : reduceMotion ? 0 : (0.5 + grade * 0.12) * (1 + d.sel * 1.5);
      d.group.rotateOnAxis(d.spin, dt * spinRate);
    }

    // contorno em rabisco: em todos; na aposta, só nos escolhidos (em branco)
    outline.selectedObjects = dice.filter((d) => d.state !== 'out' && (!selecting || d.selected)).map((d) => d.body);
    outline.setColor(selecting ? '#ffffff' : OUTLINE_ACCENT);
    outline.boilRate = reduceMotion ? 0 : 8;
    composer.render(dt);
    if (!shown) {
      shown = true;
      renderer.domElement.style.opacity = '1';
      opts.onShown?.();
    }
  };

  // Compila os shaders em segundo plano (KHR_parallel_shader_compile) antes do primeiro quadro.
  // Compilados no primeiro render, eles travavam a página por centenas de ms (mais no celular)
  // quando o navegador ainda não os tinha em cache. Enquanto isso, a prévia do painel aparece.
  let destroyed = false;
  const start = () => {
    if (destroyed || raf) return;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  };
  const warmUp = async () => {
    await Promise.resolve(); // deixa o React pôr os dados (setDice) na cena antes
    const quads = new THREE.Scene();
    const plane = new THREE.PlaneGeometry(1, 1);
    for (const m of [...outline.warmUpMaterials(), outputPass.material]) quads.add(new THREE.Mesh(plane, m));
    const before = renderer.getRenderTarget();
    // a cena desenha no alvo do composer (linear): compila a mesma variante que vai usar
    renderer.setRenderTarget(composer.readBuffer);
    const sceneReady = renderer.compileAsync(scene, camera);
    renderer.setRenderTarget(null);
    const quadsReady = renderer.compileAsync(quads, camera);
    renderer.setRenderTarget(before);
    await Promise.all([sceneReady, quadsReady]);
    plane.dispose();
  };
  Promise.race([warmUp(), new Promise((resolve) => setTimeout(resolve, 2500))])
    .catch(() => {})
    .finally(start);

  return {
    setDice,
    setGrade(value) {
      gradeTarget = Math.max(0, Math.min(5, value));
    },
    setPavor(active) {
      pavorTarget = active ? 1 : 0;
    },
    setSelecting(on) {
      if (selecting === on) return;
      selecting = on;
      if (on) clearSelectionAt = 0;
      if (!on) {
        // a marca fica um instante: se a aposta for rolada, os dados gastos são os marcados
        clearSelectionAt = time + 1.5;
        hovered = null;
        host.style.cursor = '';
      }
      emitSelection();
    },
    onSelectionChange(cb) {
      selectionCb = cb;
    },
    onHeartClick(cb) {
      heartCb = cb;
    },
    playEffect(kind, handlers = {}) {
      if (reduceMotion || !visible) {
        handlers.onPeak?.();
        handlers.onEnd?.();
        return;
      }
      // uma animação por vez: a anterior termina na hora
      if (fx) {
        if (!fx.peaked) fx.onPeak?.();
        fx.onEnd?.();
      }
      // a aposta segura a marca dos dados até eles entrarem no coração
      if (kind === 'test') clearSelectionAt = 0;
      fx = { kind, t: 0, peaked: false, ...handlers };
    },
    setMenu(open) {
      menuOpen = open;
      host.style.cursor = '';
    },
    destroy() {
      destroyed = true;
      cancelAnimationFrame(raf);
      resizeObserver.disconnect();
      intersection.disconnect();
      host.removeEventListener('pointermove', onPointer);
      host.removeEventListener('pointerdown', onDown);
      host.removeEventListener('pointerup', onUp);
      host.removeEventListener('pointerleave', onLeave);
      for (const d of dice) {
        d.body.material.dispose();
          d.label.material.dispose();
        d.lines.material.dispose();
        d.glow.material.dispose();
      }
      geometries.forEach((g) => {
        g.body.dispose();
        g.edges.dispose();
      });
      bgMaterial.dispose();
      bg.geometry.dispose();
      colorTex.dispose();
      labelTextures.forEach((t) => t.dispose());
      outline.dispose();
      composer.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    },
  };
}
