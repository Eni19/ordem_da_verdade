import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { vigiarFundo } from '@/components/fundo';
import { PAVOR_WAVE_FADE_MS, PAVOR_WAVE_SWEEP_MS } from '@/utils/pavorWave';

/**
 * Fundo animado do Pavor: um "shader gradient" no estilo waterPlane
 * (cores #606080, #8d7dca e #212121, movimento lento e granulação).
 *
 * Fica sempre montado: sem pavor mostra uma versão em tons de vermelho da
 * ficha; ativar o pavor não muda a estrutura da página. Ao ativar, o gradiente é pintado por uma
 * onda da direita para a esquerda, na mesma frente que troca as cores da
 * ficha (utils/pavorWave.ts); ao encerrar, a onda recua para a direita.
 */

// Paleta sem pavor (tons de vermelho da ficha) e paleta do pavor (do link de referência)
const BASE_COLORS = ['#521322', '#9a1c33', '#18090c'];
const PAVOR_COLORS = ['#606080', '#8d7dca', '#212121'];
const SPEED = 0.3;
const DENSITY = 1.5;
const STRENGTH = 2.3;
// Mesmo tempo da onda que troca as cores da ficha
const SPREAD_SECONDS = (PAVOR_WAVE_SWEEP_MS + PAVOR_WAVE_FADE_MS) / 1000;

const VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

// Simplex noise 3D (Ashima Arts / Stefan Gustavson, licença MIT)
const NOISE = /* glsl */ `
  vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
  vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
  vec4 permute(vec4 x) { return mod289(((x * 34.0) + 1.0) * x); }
  vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }
  float snoise(vec3 v) {
    const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
    const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
    vec3 i = floor(v + dot(v, C.yyy));
    vec3 x0 = v - i + dot(i, C.xxx);
    vec3 g = step(x0.yzx, x0.xyz);
    vec3 l = 1.0 - g;
    vec3 i1 = min(g.xyz, l.zxy);
    vec3 i2 = max(g.xyz, l.zxy);
    vec3 x1 = x0 - i1 + C.xxx;
    vec3 x2 = x0 - i2 + C.yyy;
    vec3 x3 = x0 - D.yyy;
    i = mod289(i);
    vec4 p = permute(permute(permute(
      i.z + vec4(0.0, i1.z, i2.z, 1.0))
      + i.y + vec4(0.0, i1.y, i2.y, 1.0))
      + i.x + vec4(0.0, i1.x, i2.x, 1.0));
    float n_ = 0.142857142857;
    vec3 ns = n_ * D.wyz - D.xzx;
    vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
    vec4 x_ = floor(j * ns.z);
    vec4 y_ = floor(j - 7.0 * x_);
    vec4 x = x_ * ns.x + ns.yyyy;
    vec4 y = y_ * ns.x + ns.yyyy;
    vec4 h = 1.0 - abs(x) - abs(y);
    vec4 b0 = vec4(x.xy, y.xy);
    vec4 b1 = vec4(x.zw, y.zw);
    vec4 s0 = floor(b0) * 2.0 + 1.0;
    vec4 s1 = floor(b1) * 2.0 + 1.0;
    vec4 sh = -step(h, vec4(0.0));
    vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
    vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
    vec3 p0 = vec3(a0.xy, h.x);
    vec3 p1 = vec3(a0.zw, h.y);
    vec3 p2 = vec3(a1.xy, h.z);
    vec3 p3 = vec3(a1.zw, h.w);
    vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
    p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
    vec4 m = max(0.6 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
    m = m * m;
    return 42.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
  }
`;

const FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uProgress;
  uniform vec2 uResolution;
  uniform vec3 uBase1;
  uniform vec3 uBase2;
  uniform vec3 uBase3;
  uniform vec3 uColor1;
  uniform vec3 uColor2;
  uniform vec3 uColor3;
  uniform float uDensity;
  uniform float uStrength;
  varying vec2 vUv;
  ${NOISE}

  void main() {
    float aspect = uResolution.x / uResolution.y;

    // Plano inclinado (rotação ~ -60°) com dobras lentas, como o waterPlane
    vec2 p = vUv - 0.5;
    p.x *= aspect;
    float a = -1.05;
    p = mat2(cos(a), -sin(a), sin(a), cos(a)) * p;

    float t = uTime;
    float warp = snoise(vec3(p * uDensity, t * 0.6)) * 0.35 * uStrength / 2.3;
    float n1 = snoise(vec3(p * uDensity + warp, t));
    float n2 = snoise(vec3(p * uDensity * 0.6 - warp, t * 0.7 + 10.0));

    float m1 = smoothstep(-0.55, 0.65, n1);
    float m2 = smoothstep(-0.15, 0.85, n2);
    vec3 baseCol = mix(mix(uBase1, uBase2, m1), uBase3, m2);
    vec3 col = mix(mix(uColor1, uColor2, m1), uColor3, m2);

    // Onda que pinta da direita para a esquerda (mesma forma de utils/pavorWave.ts)
    float y = 1.0 - vUv.y;
    float wave = 1.0 - vUv.x + sin(y * 3.14159 * 3.0) * 0.04 + snoise(vec3(vUv * 4.0, t * 0.6)) * 0.015;
    // Deslocada para fora da tela quando o pavor está desligado (nada coberto em 0)
    float front = wave + 0.07 - uProgress * 1.2;
    float covered = 1.0 - smoothstep(-0.03, 0.0, front);
    // Borda lilás fina que brilha na frente enquanto ela passa
    float rim = (1.0 - smoothstep(0.0, 0.02, abs(front))) * step(0.001, uProgress) * step(uProgress, 0.999);

    // Granulação
    float grain = fract(sin(dot(gl_FragCoord.xy + t * 60.0, vec2(12.9898, 78.233))) * 43758.5453);
    vec3 finalColor = mix(baseCol, col, covered) + uColor2 * rim * 0.9;
    finalColor += (grain - 0.5) * 0.06;
    gl_FragColor = vec4(finalColor, 1.0);
  }
`;

export default function PavorGradient({ active }: { active: boolean }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const activeRef = useRef(active);
  activeRef.current = active;

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: false });
    // Resolução reduzida: o gradiente é suave e isso poupa muito a GPU
    renderer.setPixelRatio(0.5);
    renderer.setClearColor(0x000000, 1);
    container.appendChild(renderer.domElement);
    Object.assign(renderer.domElement.style, { width: '100%', height: '100%', display: 'block' });

    const uniforms = {
      uTime: { value: 8 },
      uProgress: { value: 0 },
      uResolution: { value: new THREE.Vector2(1, 1) },
      uBase1: { value: new THREE.Color(BASE_COLORS[0]) },
      uBase2: { value: new THREE.Color(BASE_COLORS[1]) },
      uBase3: { value: new THREE.Color(BASE_COLORS[2]) },
      uColor1: { value: new THREE.Color(PAVOR_COLORS[0]) },
      uColor2: { value: new THREE.Color(PAVOR_COLORS[1]) },
      uColor3: { value: new THREE.Color(PAVOR_COLORS[2]) },
      uDensity: { value: DENSITY },
      uStrength: { value: STRENGTH },
    };
    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const geometry = new THREE.PlaneGeometry(2, 2);
    const material = new THREE.ShaderMaterial({ uniforms, vertexShader: VERTEX, fragmentShader: FRAGMENT });
    scene.add(new THREE.Mesh(geometry, material));

    const resize = () => {
      const { clientWidth, clientHeight } = container;
      renderer.setSize(clientWidth, clientHeight, false);
      uniforms.uResolution.value.set(clientWidth, clientHeight);
      renderer.render(scene, camera);
    };
    resize();
    window.addEventListener('resize', resize);

    // ~30 fps (o gradiente vermelho fica sempre animado ao fundo)
    const tapado = vigiarFundo(container);
    const clock = new THREE.Clock();
    let frameId = 0;
    let accumulated = 0;
    let linear = 0; // progresso linear 0..1 (suavizado ao enviar para o shader)
    const animate = () => {
      frameId = requestAnimationFrame(animate);
      accumulated += clock.getDelta();
      if (accumulated < 1 / 30) return;
      const dt = Math.min(accumulated, 0.1);
      accumulated = 0;

      const target = activeRef.current ? 1 : 0;
      if (linear === target && tapado(performance.now())) return;
      linear = target > linear ? Math.min(1, linear + dt / SPREAD_SECONDS) : Math.max(0, linear - dt / SPREAD_SECONDS);
      // Linear, para acompanhar os atrasos lineares da onda na ficha
      uniforms.uProgress.value = linear;
      uniforms.uTime.value += dt * SPEED;
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(frameId);
      window.removeEventListener('resize', resize);
      geometry.dispose();
      material.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  return <div ref={containerRef} aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10" />;
}
