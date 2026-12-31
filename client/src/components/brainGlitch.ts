// Cérebro do perfil em three.js: um plano com a imagem (public/profile/cerebro.png)
// desenhado por um shader próprio.
//
// - Base: o hemisfério cinza da imagem, espelhado, vira um cérebro inteiro em cinza.
// - Atividade (0–1, ímpeto ou análise): um glitch iridescente avança da esquerda sobre o cinza.
//   As faixas horizontais esticam os pixels, rastros escapam do contorno para a esquerda, e a cor
//   é de película fina (arco-íris que desliza com o tempo). Na frente do avanço, um corte brilhante.
// - Disparo (ganhou recurso): o glitch treme e separa as cores por um instante.
// - Contorno em rabisco: linha branca de adesivo que "ferve" (semente em degraus, ~8 por segundo)
//   e hachura fina por dentro, mesma técnica do ScribbleOutlinePass, só que feita no próprio shader
//   porque a máscara do passe pegaria o retângulo do plano, não o recorte do cérebro.
// - Formação ao abrir: o cérebro se forma de um ruído por profundidade, com frente iridescente
//   (ideia do efeito "holo-formation").
// - O plano inclina em 3D seguindo o cursor.
//
// Sem WebGL, createBrainGlitch devolve null e o componente mostra a imagem parada.

import * as THREE from 'three';
import { vigiarFundo } from '@/components/fundo';

export const BRAIN_IMAGE = '/profile/cerebro.png';

// Margens do plano em volta do cérebro (espaço para os rastros e o contorno)
const PAD = new THREE.Vector2(0.17, 0.07);
const IMAGE_ASPECT = 480 / 573;
export const BRAIN_VIEW_ASPECT = (IMAGE_ASPECT / (1 - 2 * PAD.x)) * (1 - 2 * PAD.y);
const MIDLINE = 0.515; // divisão dos hemisférios na imagem (0–1)

/** Deslocamento de matiz da película por perfil (0–1). */
export const BRAIN_HUES = { executor: 0.0, analista: 0.45, vigilante: 0.28, neutro: 0.82 } as const;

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
  uniform vec2 uPad;
  uniform vec2 uRes;
  uniform float uMid;
  uniform float uTime;
  uniform float uActivity;
  uniform float uBurst;
  uniform float uBoil;
  uniform float uForm;
  uniform float uHue;

  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
  }

  vec2 toBrain(vec2 uv) { return (uv - uPad) / (1.0 - 2.0 * uPad); }

  // Cérebro cinza inteiro: o lado esquerdo é o direito espelhado
  vec4 grayAt(vec2 b) {
    if (b.y < 0.0 || b.y > 1.0) return vec4(0.0);
    vec2 s = b;
    if (s.x < uMid) s.x = 2.0 * uMid - s.x;
    if (s.x < 0.0 || s.x > 1.0) return vec4(0.0);
    vec4 t = texture2D(uMap, s);
    float l = dot(t.rgb, vec3(0.299, 0.587, 0.114));
    return vec4(vec3(l), t.a);
  }

  // Película fina: arco-íris que desliza (paleta de cossenos)
  vec3 film(float h) {
    return 0.5 + 0.5 * cos(6.28318 * (h + vec3(0.0, 0.33, 0.67)));
  }

  // Mapa de gradiente cíclico (como a referência): violeta, azul, verde, amarelo, laranja, magenta
  vec3 ramp(float t) {
    t = fract(t) * 7.0;
    vec3 c0 = vec3(0.09, 0.0, 0.16);
    vec3 c1 = vec3(0.36, 0.12, 0.84);
    vec3 c2 = vec3(0.17, 0.42, 1.0);
    vec3 c3 = vec3(0.13, 0.83, 0.6);
    vec3 c4 = vec3(0.86, 0.95, 0.23);
    vec3 c5 = vec3(1.0, 0.62, 0.05);
    vec3 c6 = vec3(1.0, 0.2, 0.62);
    if (t < 1.0) return mix(c0, c1, t);
    if (t < 2.0) return mix(c1, c2, t - 1.0);
    if (t < 3.0) return mix(c2, c3, t - 2.0);
    if (t < 4.0) return mix(c3, c4, t - 3.0);
    if (t < 5.0) return mix(c4, c5, t - 4.0);
    if (t < 6.0) return mix(c5, c6, t - 5.0);
    return mix(c6, c0, t - 6.0);
  }

  void main() {
    vec2 b = toBrain(vUv);
    float a = uActivity;

    // ---------- glitch por faixas ----------
    float rows = 150.0;
    float row = floor(b.y * rows);
    float rn = hash(vec2(row, 3.7));
    float flick = hash(vec2(row, floor(uTime * (5.0 + 12.0 * uBurst))));

    // frente do avanço: da borda esquerda (0) até passar da direita (1)
    float front = a * 1.1 - 0.04
      + (noise(vec2(row * 0.18, uTime * 0.6)) - 0.5) * (0.06 + 0.12 * a)
      + (flick - 0.5) * 0.035 * (1.0 + 2.0 * uBurst);

    float amp = 0.006 + 0.02 * a + 0.07 * uBurst;
    float dx = (flick - 0.5) * amp * step(0.55 - 0.3 * uBurst, rn);
    float q = mix(300.0, 9.0, rn * rn);                      // faixas com pixels esticados
    vec2 gb = vec2(floor((b.x + dx) * q + 0.5) / q, b.y);

    vec4 g0 = grayAt(b);
    vec4 gc = grayAt(gb);

    // rastros que escapam do contorno para a esquerda
    // comprimento respira devagar, cada faixa no seu ritmo (rastro arrastado)
    float rowSpeed = 0.25 + hash(vec2(row, 9.1)) * 0.6;
    float breathe = 0.55 + 0.45 * sin(uTime * rowSpeed + rn * 6.2831);
    float smearLen = (0.04 + 0.3 * rn * rn) * (0.25 + a + uBurst) * breathe;
    float smearA = 0.0;
    float smearL = 0.0;
    for (int k = 1; k <= 5; k++) {
      float fk = float(k) / 5.0;
      vec4 s = grayAt(vec2(gb.x + smearLen * fk, b.y));
      float w = s.a * (1.0 - fk * 0.85);
      if (w > smearA) { smearA = w; smearL = s.r; }
    }

    // manchas que escorrem para a esquerda ao longo do rastro
    float drift = noise(vec2((b.x + uTime * 0.05 * (0.5 + rowSpeed)) * 9.0, row * 0.37));
    smearA *= smoothstep(0.15, 0.75, drift);

    float inColor = step(b.x, front);
    float colorA = max(gc.a, smearA * step(0.25, rn + a * 0.5)) * inColor;
    // luminância borrada ao longo da faixa (tinta arrastada)
    float blurL = 0.0;
    for (int k = -2; k <= 2; k++) blurL += grayAt(vec2(gb.x + float(k) * 0.012, b.y)).r;
    blurL /= 5.0;
    float lum = gc.a > 0.5 ? mix(gc.r, blurL, 0.65) : smearL;

    // separação de cores no disparo
    float split = 0.004 + 0.02 * uBurst;
    float lr = grayAt(gb + vec2(split, 0.0)).r;
    float lb = grayAt(gb - vec2(split, 0.0)).r;

    float lowN = noise(vec2(gb.x * 3.0, b.y * 5.0 + uTime * 0.15));
    float h = (1.0 - b.y) * 0.55 + lum * 0.35 + lowN * 0.35 + rn * 0.06 + uTime * 0.035 + uHue;
    vec3 iri = vec3(ramp(h + (lr - lum) * 0.5).r, ramp(h).g, ramp(h + (lb - lum) * 0.5).b);
    iri *= mix(0.12, 1.25, smoothstep(0.08, 0.8, lum));
    iri += step(0.985, hash(vec2(row, floor(gb.x * q)))) * 0.5;     // fiapos claros

    // corte brilhante na frente
    float seam = (1.0 - smoothstep(0.0, 0.012, abs(b.x - front))) * g0.a * step(0.02, a);

    // ---------- cinza com hachura ----------
    vec3 gray = g0.rgb * 0.95;
    float hatch = step(0.86, fract((vUv.x * uRes.x + vUv.y * uRes.y) / 7.0 + uTime * 0.25 * step(0.0, uBoil)));
    gray = mix(gray, vec3(1.0), hatch * 0.05 * g0.a);

    vec3 col = mix(gray, iri, inColor * step(0.01, colorA));
    float alpha = max(g0.a * (1.0 - inColor), colorA);
    col += seam * mix(vec3(1.0), film(uTime * 0.3 + uHue), 0.4);
    alpha = max(alpha, seam * 0.9);

    // ---------- contorno em rabisco (fora da silhueta) ----------
    vec2 px = 1.0 / uRes;
    float boilSeed = uBoil * 7.13;
    vec2 wob = (vec2(noise(vUv * 38.0 + boilSeed), noise(vUv * 38.0 - boilSeed + 4.0)) - 0.5) * 6.0 * px;
    vec2 wob2 = (vec2(noise(vUv * 21.0 + boilSeed * 1.7), noise(vUv * 21.0 + 9.0 - boilSeed)) - 0.5) * 11.0 * px;
    float here = grayAt(toBrain(vUv + wob)).a;
    float edge1 = 0.0;
    float edge2 = 0.0;
    for (int i = 0; i < 8; i++) {
      float ang = float(i) * 0.785398;
      vec2 d = vec2(cos(ang), sin(ang));
      edge1 = max(edge1, grayAt(toBrain(vUv + wob + d * 2.4 * px)).a);
      edge2 = max(edge2, grayAt(toBrain(vUv + wob2 + d * 3.2 * px)).a);
    }
    float line1 = step(0.5, edge1) * (1.0 - step(0.5, here));
    float line2 = step(0.5, edge2) * (1.0 - step(0.5, grayAt(toBrain(vUv + wob2)).a)) * 0.35;
    float line = max(line1, line2) * (1.0 - step(0.5, g0.a));
    col = mix(col, vec3(1.0), step(0.01, line));
    alpha = max(alpha, line * 0.92);

    // ---------- formação ao abrir ----------
    float depth = noise(vUv * 7.0) * 0.6 + length(vUv - vec2(0.5)) * 0.9;
    float formed = smoothstep(depth - 0.08, depth, uForm * 1.5);
    float front2 = (1.0 - smoothstep(0.0, 0.1, abs(uForm * 1.5 - depth))) * step(uForm, 0.99);
    col = mix(col, film(depth * 2.0 + uTime * 0.2), front2 * 0.8);
    alpha *= formed;
    alpha = max(alpha, front2 * g0.a * 0.8);

    // grão
    col += (hash(vUv * uRes + floor(uTime * 24.0)) - 0.5) * 0.07;

    gl_FragColor = vec4(clamp(col, 0.0, 1.0) * alpha, alpha);
  }
`;

export interface BrainGlitch {
  setActivity: (value: number) => void;
  pulse: (strength?: number) => void;
  setHue: (hue: number) => void;
  destroy: () => void;
}

export function createBrainGlitch(host: HTMLElement, hue: number): BrainGlitch | null {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true, premultipliedAlpha: true });
  } catch {
    return null;
  }
  renderer.setClearColor(0x000000, 0);
  renderer.domElement.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block';
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(18, BRAIN_VIEW_ASPECT, 0.1, 50);
  const planeH = 2;
  const planeW = planeH * BRAIN_VIEW_ASPECT;
  // distância para o plano preencher a altura da vista (com folga para a inclinação)
  camera.position.z = (planeH / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))) * 1.04;

  const texture = new THREE.TextureLoader().load(BRAIN_IMAGE);
  texture.colorSpace = THREE.NoColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;

  const uniforms = {
    uMap: { value: texture },
    uPad: { value: PAD.clone() },
    uRes: { value: new THREE.Vector2(1, 1) },
    uMid: { value: MIDLINE },
    uTime: { value: 0 },
    uActivity: { value: 0 },
    uBurst: { value: 0 },
    uBoil: { value: 0 },
    uForm: { value: 0 },
    uHue: { value: hue },
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader,
    transparent: true,
    premultipliedAlpha: true,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(planeW, planeH), material);
  scene.add(mesh);

  const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  let target = 0;
  let activity = 0;
  let burst = 0;
  let time = 0;
  let form = reduceMotion ? 1 : 0;
  let last = performance.now();
  let raf = 0;
  let visible = true;
  const tilt = { x: 0, y: 0, tx: 0, ty: 0 };

  const resize = () => {
    const w = host.clientWidth;
    const h = host.clientHeight;
    if (!w || !h) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    uniforms.uRes.value.set(w * dpr, h * dpr);
  };
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(host);
  resize();

  const onPointer = (e: PointerEvent) => {
    const rect = host.getBoundingClientRect();
    tilt.tx = ((e.clientY - rect.top) / rect.height - 0.5) * -0.35;
    tilt.ty = ((e.clientX - rect.left) / rect.width - 0.5) * 0.45;
  };
  const onLeave = () => {
    tilt.tx = 0;
    tilt.ty = 0;
  };
  host.addEventListener('pointermove', onPointer);
  host.addEventListener('pointerleave', onLeave);

  const intersection = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
  });
  intersection.observe(host);
  const tapado = vigiarFundo(host);

  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    if (!visible) {
      last = now;
      return;
    }
    // em calma, 30 quadros por segundo bastam; a taxa cheia fica para a formação, o choque e o mouse
    const calmo = form >= 1 && burst < 0.02 && Math.abs(tilt.tx - tilt.x) < 0.002 && Math.abs(tilt.ty - tilt.y) < 0.002;
    if (calmo && (now - last < 1000 / 30 - 2 || tapado(now))) return;
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    time += dt;
    activity += (target - activity) * (1 - Math.exp(-dt * 2.5));
    burst *= Math.exp(-dt * 2.4);
    form = Math.min(1, form + dt / 1.6);
    const ease = 1 - Math.exp(-dt * 6);
    tilt.x += (tilt.tx - tilt.x) * ease;
    tilt.y += (tilt.ty - tilt.y) * ease;
    mesh.rotation.x = tilt.x + (reduceMotion ? 0 : Math.sin(time * 0.5) * 0.03);
    mesh.rotation.y = tilt.y + (reduceMotion ? 0 : Math.sin(time * 0.37) * 0.05);

    uniforms.uTime.value = reduceMotion ? 0 : time;
    uniforms.uActivity.value = activity;
    uniforms.uBurst.value = burst;
    uniforms.uBoil.value = reduceMotion ? 0 : Math.floor(time * 8);
    uniforms.uForm.value = form;
    renderer.render(scene, camera);
  };
  raf = requestAnimationFrame(frame);

  return {
    setActivity(value) {
      target = Math.max(0, Math.min(1, value));
    },
    pulse(strength = 1) {
      burst = Math.min(1.4, burst + strength);
    },
    setHue(next) {
      uniforms.uHue.value = next;
    },
    destroy() {
      cancelAnimationFrame(raf);
      resizeObserver.disconnect();
      intersection.disconnect();
      host.removeEventListener('pointermove', onPointer);
      host.removeEventListener('pointerleave', onLeave);
      material.dispose();
      mesh.geometry.dispose();
      texture.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    },
  };
}
