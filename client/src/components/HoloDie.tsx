import { useEffect, useRef } from 'react';
import * as THREE from 'three';

/**
 * Dado 3D holográfico (three.js) com a face de maior valor voltada para cima.
 * O sólido gira em vista 3/4 com a face do topo destacada; o número fica no
 * centro do sólido, sempre de frente para o usuário (billboard) para ser legível.
 * Efeito: faces translúcidas com fresnel, scanlines, flicker e "glitch"
 * esporádico (fatias deslocadas + separação RGB no número).
 */

interface HoloDieProps {
  sides: number; // 4, 6, 8, 10, 12 ou 20
  color?: string;
  className?: string;
  opacity?: number; // multiplica a opacidade das faces (1 = padrão)
  // Permite girar a geometria arrastando (o número continua parado); duplo clique volta ao início
  interactive?: boolean;
  // Número mostrado no dado (padrão: o maior valor, `sides`)
  label?: string | number;
  // Enquanto true, o dado tomba de forma caótica; ao parar, volta suavemente à posição
  rolling?: boolean;
  /** Velocidade do giro enquanto rola (1 = normal); o teste desacelera o dado antes de parar. */
  rollSpeed?: number;
  // Fonte do número (CSS font-family); padrão Roboto Mono
  labelFontFamily?: string;
}

// ---------- Geometria ----------

// Trapezoedro pentagonal (d10). Altura do anel calculada para as pipas serem planas.
function createD10Geometry(): THREE.BufferGeometry {
  const c = Math.cos(Math.PI / 5);
  const tip = 1;
  const ring = tip * (1 - c) / (1 + c);
  const top = new THREE.Vector3(0, tip, 0);
  const bottom = new THREE.Vector3(0, -tip, 0);
  const upper = Array.from({ length: 5 }, (_, i) => {
    const a = (i * 2 * Math.PI) / 5;
    return new THREE.Vector3(Math.cos(a), ring, Math.sin(a));
  });
  const lower = Array.from({ length: 5 }, (_, i) => {
    const a = ((i + 0.5) * 2 * Math.PI) / 5;
    return new THREE.Vector3(Math.cos(a), -ring, Math.sin(a));
  });

  const triangles: THREE.Vector3[][] = [];
  for (let i = 0; i < 5; i++) {
    const next = (i + 1) % 5;
    triangles.push([top, upper[i], lower[i]], [top, lower[i], upper[next]]);
    triangles.push([bottom, lower[i], upper[next]], [bottom, upper[next], lower[next]]);
  }

  const positions: number[] = [];
  for (const [a, b, d] of triangles) {
    // Garante a normal apontando para fora
    const normal = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(d, a));
    const centroid = new THREE.Vector3().add(a).add(b).add(d);
    const ordered = normal.dot(centroid) >= 0 ? [a, b, d] : [a, d, b];
    ordered.forEach((v) => positions.push(v.x, v.y, v.z));
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  return geometry;
}

function createBaseGeometry(sides: number): THREE.BufferGeometry {
  switch (sides) {
    case 4: return new THREE.TetrahedronGeometry(1);
    case 6: return new THREE.BoxGeometry(1, 1, 1);
    case 8: return new THREE.OctahedronGeometry(1);
    case 10: return createD10Geometry();
    case 12: return new THREE.DodecahedronGeometry(1);
    case 20: return new THREE.IcosahedronGeometry(1);
    default: return new THREE.BoxGeometry(1, 1, 1);
  }
}

// Como cada dado é apresentado:
// - 'face': apoiado numa face (a de maior valor fica virada para cima)
// - 'base': apoiado numa face virada para baixo, com a ponta para cima (pirâmide do d4)
// - 'axis': pontas para cima/baixo, girando só na horizontal em volta do eixo vertical
export interface DieConfig {
  orientation: 'face' | 'base' | 'axis';
  scale: number; // ajuste de tamanho depois da normalização (raio 1)
  tilt: number; // inclinação do eixo de giro na direção do usuário (radianos)
  labelHeight: number; // altura do número em relação ao centro do sólido
  offsetY?: number; // desloca o dado inteiro na vertical dentro do quadro
  spin?: number; // velocidade do giro horizontal (rad/s)
  // Rolagem: velocidade do tombo vertical (rad/s) e amplitude da oscilação (rad).
  // O giro horizontal é sempre o movimento principal.
  rollFlip?: number;
  rollWobble?: number;
}

export const DIE_CONFIG: Record<number, DieConfig> = {
  // A pirâmide gira quase só na horizontal ao rolar (tombos verticais ficam estranhos nela)
  4: { orientation: 'base', scale: 1.45, tilt: 0, labelHeight: -0.32, offsetY: 0.2, rollFlip: 0, rollWobble: 0.18 },
  6: { orientation: 'face', scale: 1, tilt: 0.25, labelHeight: -0.1 },
  8: { orientation: 'axis', scale: 1, tilt: -0.15, labelHeight: 0.18 },
  10: { orientation: 'axis', scale: 1, tilt: -0.05, labelHeight: 0, spin: 0.2 },
  // Sem inclinação: a face oposta à do topo fica apoiada como base, sempre para baixo
  12: { orientation: 'face', scale: 1, tilt: 0, labelHeight: 0 },
  20: { orientation: 'face', scale: 1, tilt: 0.25, labelHeight: 0 },
};

export const DEFAULT_DIE_CONFIG: DieConfig = { orientation: 'face', scale: 1, tilt: 0.25, labelHeight: 0 };

// Orienta o sólido, centraliza, normaliza o tamanho e retorna a normal (em
// coordenadas do objeto) da face que representa o maior valor.
export function prepareDieGeometry(
  sides: number,
  config: DieConfig
): { geometry: THREE.BufferGeometry; highlightNormal: THREE.Vector3 } {
  let geometry = createBaseGeometry(sides);
  if (geometry.index) geometry = geometry.toNonIndexed();

  // Para 'face'/'base' a face de apoio é a mais virada para cima; para 'axis'
  // a face de maior valor é uma das de cima, a mais virada para o usuário.
  const preferred = config.orientation === 'axis'
    ? new THREE.Vector3(0, 1, 1).normalize()
    : new THREE.Vector3(0, 1, 0);

  const pos = geometry.getAttribute('position');
  let highlightNormal = new THREE.Vector3();
  let bestScore = -Infinity;

  for (let i = 0; i < pos.count; i += 3) {
    const a = new THREE.Vector3().fromBufferAttribute(pos, i);
    const b = new THREE.Vector3().fromBufferAttribute(pos, i + 1);
    const c = new THREE.Vector3().fromBufferAttribute(pos, i + 2);
    const normal = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a)).normalize();
    const centroid = new THREE.Vector3().add(a).add(b).add(c);
    if (normal.dot(centroid) < 0) normal.negate();
    const score = normal.dot(preferred);
    if (score > bestScore) {
      bestScore = score;
      highlightNormal = normal;
    }
  }

  if (config.orientation === 'face') {
    const rotation = new THREE.Quaternion().setFromUnitVectors(highlightNormal, new THREE.Vector3(0, 1, 0));
    geometry.applyQuaternion(rotation);
    highlightNormal = new THREE.Vector3(0, 1, 0);
  } else if (config.orientation === 'base') {
    // Base para baixo; no d4 o valor fica na ponta, então nenhuma face é destacada
    const rotation = new THREE.Quaternion().setFromUnitVectors(highlightNormal, new THREE.Vector3(0, -1, 0));
    geometry.applyQuaternion(rotation);
    highlightNormal = new THREE.Vector3();
  }

  geometry.computeBoundingSphere();
  const scale = 1 / (geometry.boundingSphere?.radius ?? 1);
  geometry.scale(scale, scale, scale);

  // Centraliza verticalmente (o d4 apoiado na face fica deslocado para baixo)
  geometry.computeBoundingBox();
  const box = geometry.boundingBox!;
  geometry.translate(0, -(box.min.y + box.max.y) / 2, 0);
  geometry.scale(config.scale, config.scale, config.scale);
  geometry.computeVertexNormals();

  return { geometry, highlightNormal };
}

// ---------- Shaders ----------

const GLITCH_VERTEX_CHUNK = /* glsl */ `
  uniform float uTime;
  uniform float uGlitch;
  uniform vec3 uHighlightNormal;
  float hash(float n) { return fract(sin(n) * 43758.5453); }
  vec4 glitchWorld(vec3 p) {
    vec4 world = modelMatrix * vec4(p, 1.0);
    float slice = floor(world.y * 9.0);
    float burst = floor(uTime * 24.0);
    world.x += (hash(slice + burst) - 0.5) * uGlitch * 0.35;
    return world;
  }
`;

const SURFACE_VERTEX = /* glsl */ `
  ${GLITCH_VERTEX_CHUNK}
  varying vec3 vNormal;
  varying vec3 vViewDir;
  varying float vWorldY;
  varying float vTopFace;
  void main() {
    vec4 world = glitchWorld(position);
    vec4 mv = viewMatrix * world;
    vNormal = normalize(normalMatrix * normal);
    vViewDir = normalize(-mv.xyz);
    vWorldY = world.y;
    // Destaca a face que representa o maior valor
    vTopFace = step(0.98, dot(normal, uHighlightNormal));
    gl_Position = projectionMatrix * mv;
  }
`;

const SURFACE_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform float uTime;
  uniform float uFlicker;
  uniform float uOpacity;
  varying vec3 vNormal;
  varying vec3 vViewDir;
  varying float vWorldY;
  varying float vTopFace;
  void main() {
    float fresnel = pow(1.0 - abs(dot(normalize(vNormal), vViewDir)), 2.0);
    float scan = 0.6 + 0.4 * sin(vWorldY * 70.0 - uTime * 5.0);
    float band = smoothstep(0.0, 0.08, abs(fract(vWorldY * 0.6 - uTime * 0.35) - 0.5));
    float alpha = (0.08 + fresnel * 0.6) * scan * mix(1.8, 1.0, band);
    alpha += vTopFace * (0.22 + 0.06 * sin(uTime * 3.0));
    gl_FragColor = vec4(uColor * (0.7 + fresnel), min(alpha * uOpacity, 1.0) * uFlicker);
  }
`;

const EDGE_VERTEX = /* glsl */ `
  ${GLITCH_VERTEX_CHUNK}
  void main() {
    gl_Position = projectionMatrix * viewMatrix * glitchWorld(position);
  }
`;

const EDGE_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform float uFlicker;
  uniform float uEdgeAlpha;
  void main() {
    gl_FragColor = vec4(mix(uColor, vec3(1.0), 0.3), 0.95 * uFlicker * uEdgeAlpha);
  }
`;

const DEPTH_ONLY_FRAGMENT = /* glsl */ `
  void main() {
    gl_FragColor = vec4(0.0);
  }
`;

const LABEL_VERTEX = /* glsl */ `
  ${GLITCH_VERTEX_CHUNK}
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * viewMatrix * glitchWorld(position);
  }
`;

// Textura: canal R = preenchimento do número (branco); alpha = número + contorno escuro
const LABEL_FRAGMENT = /* glsl */ `
  uniform sampler2D uMap;
  uniform vec3 uColor;
  uniform float uGlitch;
  uniform float uFlicker;
  varying vec2 vUv;
  void main() {
    vec4 tex = texture2D(uMap, vUv);
    float split = uGlitch * 0.05;
    float fillR = texture2D(uMap, vUv + vec2(split, 0.0)).r;
    float fillB = texture2D(uMap, vUv - vec2(split, 0.0)).r;
    vec3 ink = mix(uColor, vec3(1.0), 0.85);
    vec3 color = vec3(fillR * ink.r, tex.r * ink.g, fillB * ink.b);
    float alpha = max(tex.a, max(fillR, fillB)) * mix(1.0, uFlicker, step(0.001, uGlitch) * 0.5);
    gl_FragColor = vec4(color, alpha);
  }
`;

const DEFAULT_LABEL_FONT = "'Roboto Mono', monospace";
const labelFont = (text: string, family = DEFAULT_LABEL_FONT) => `700 ${text.length > 1 ? 165 : 200}px ${family}`;

function drawLabel(canvas: HTMLCanvasElement, text: string, family?: string) {
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = labelFont(text, family);
  ctx.lineJoin = 'round';
  ctx.lineWidth = 28;
  ctx.strokeStyle = '#000000';
  ctx.strokeText(text, 128, 140);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(text, 128, 140);
}

function createLabelTexture(getText: () => string, family?: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  drawLabel(canvas, getText(), family);
  const texture = new THREE.CanvasTexture(canvas);
  texture.anisotropy = 4;
  // Redesenha quando a fonte terminar de carregar (senão fica a fonte substituta)
  document.fonts?.load(labelFont(getText(), family)).then(() => {
    drawLabel(canvas, getText(), family);
    texture.needsUpdate = true;
  }).catch(() => {});
  return texture;
}

// Tamanho (unidades do mundo) do número holográfico; o dado tem raio 1
const LABEL_SIZE = 1.1;

// ---------- Componente ----------

export default function HoloDie({
  sides,
  color = '#ff1744',
  className = '',
  opacity = 1,
  interactive = false,
  label,
  rolling = false,
  rollSpeed = 1,
  labelFontFamily,
}: HoloDieProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const colorRef = useRef(new THREE.Color(color));
  // A cor caminha suavemente até a cor pedida (ex.: troca de esquema no Pavor)
  const targetColorRef = useRef(new THREE.Color(color));
  const labelText = String(label ?? sides);
  const labelTextRef = useRef(labelText);
  const labelTextureRef = useRef<THREE.CanvasTexture | null>(null);
  const rollingRef = useRef(rolling);
  const rollSpeedRef = useRef(rollSpeed);
  useEffect(() => {
    rollSpeedRef.current = rollSpeed;
  }, [rollSpeed]);

  useEffect(() => {
    targetColorRef.current.set(color);
  }, [color]);

  // Troca o número sem recriar a cena
  useEffect(() => {
    labelTextRef.current = labelText;
    const texture = labelTextureRef.current;
    if (!texture) return;
    drawLabel(texture.image as HTMLCanvasElement, labelText, labelFontFamily);
    texture.needsUpdate = true;
  }, [labelText, labelFontFamily]);

  useEffect(() => {
    rollingRef.current = rolling;
  }, [rolling]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setClearColor(0x000000, 0);
    container.appendChild(renderer.domElement);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';

    const scene = new THREE.Scene();
    // Vista 3/4 para a geometria do dado ficar evidente
    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 20);
    camera.position.set(0, 2.1, 4.5);
    camera.lookAt(0, 0.15, 0);

    const uniforms = {
      uTime: { value: 0 },
      uGlitch: { value: 0 },
      uFlicker: { value: 1 },
      uColor: { value: colorRef.current },
      uHighlightNormal: { value: new THREE.Vector3(0, 1, 0) },
      uOpacity: { value: opacity },
    };

    const config = DIE_CONFIG[sides] ?? DEFAULT_DIE_CONFIG;
    const { geometry, highlightNormal } = prepareDieGeometry(sides, config);
    uniforms.uHighlightNormal.value.copy(highlightNormal);
    const holoBlend = {
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    } as const;

    const surface = new THREE.Mesh(
      geometry,
      new THREE.ShaderMaterial({
        uniforms,
        vertexShader: SURFACE_VERTEX,
        fragmentShader: SURFACE_FRAGMENT,
        side: THREE.DoubleSide,
        ...holoBlend,
      })
    );

    const edgesGeometry = new THREE.EdgesGeometry(geometry, 8);
    const createEdges = (alpha: number, depthTest: boolean) =>
      new THREE.LineSegments(
        edgesGeometry,
        new THREE.ShaderMaterial({
          uniforms: { ...uniforms, uEdgeAlpha: { value: alpha } },
          vertexShader: EDGE_VERTEX,
          fragmentShader: EDGE_FRAGMENT,
          depthTest,
          ...holoBlend,
        })
      );
    const edges = createEdges(1, true);
    edges.renderOrder = 10;
    surface.renderOrder = 6;

    const die = new THREE.Group();
    die.add(surface, edges);

    // Pré-passe só de profundidade: o que fica atrás das faces da frente é
    // cortado, e as arestas de trás aparecem apenas como um "fantasma" fraco.
    // Evita as ilusões de ótica do wireframe (não dá para saber qual lado é a frente).
    const occluder = new THREE.Mesh(
      geometry,
      new THREE.ShaderMaterial({
        uniforms,
        vertexShader: SURFACE_VERTEX,
        fragmentShader: DEPTH_ONLY_FRAGMENT,
        colorWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: 1,
        polygonOffsetUnits: 1,
      })
    );
    occluder.renderOrder = -1;
    const ghostEdges = createEdges(0.15, false);
    ghostEdges.renderOrder = 1;
    die.add(occluder, ghostEdges);
    const tilt = new THREE.Group();
    tilt.rotation.x = config.tilt;
    tilt.position.y = config.offsetY ?? 0;
    tilt.add(die);
    scene.add(tilt);

    // Número em billboard no centro do sólido: sempre de frente e em pé
    const labelTexture = createLabelTexture(() => labelTextRef.current, labelFontFamily);
    labelTextureRef.current = labelTexture;
    const labelGeometry = new THREE.PlaneGeometry(LABEL_SIZE, LABEL_SIZE);
    const label = new THREE.Mesh(
      labelGeometry,
      new THREE.ShaderMaterial({
        uniforms: { ...uniforms, uMap: { value: labelTexture } },
        vertexShader: LABEL_VERTEX,
        fragmentShader: LABEL_FRAGMENT,
        transparent: true,
        depthTest: false,
        depthWrite: false,
      })
    );
    // Entre as arestas de trás e as faces/arestas da frente: o número fica "dentro" do sólido
    label.renderOrder = 5;
    scene.add(label);

    const resize = () => {
      const { clientWidth, clientHeight } = container;
      if (!clientWidth || !clientHeight) return;
      renderer.setSize(clientWidth, clientHeight, false);
      camera.aspect = clientWidth / clientHeight;
      camera.updateProjectionMatrix();
    };
    resize();
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(container);

    // Rotação feita pelo usuário (arrastando), composta com o giro automático
    const userRotation = new THREE.Quaternion();
    const spinRotation = new THREE.Quaternion();
    const identity = new THREE.Quaternion();
    const axisX = new THREE.Vector3(1, 0, 0);
    const axisY = new THREE.Vector3(0, 1, 0);
    const rollEuler = new THREE.Euler();
    let wasRolling = false;
    let rollSpeedNow = 1;
    let rollTime = 0;
    const dragStep = new THREE.Quaternion();
    const dragVelocity = { x: 0, y: 0 };
    let spinAngle = 0;
    let isDragging = false;
    let isResetting = false;
    let lastPointer = { x: 0, y: 0 };

    const applyDrag = (dx: number, dy: number) => {
      dragStep.setFromAxisAngle(axisY, dx * 0.012);
      userRotation.premultiply(dragStep);
      dragStep.setFromAxisAngle(axisX, dy * 0.012);
      userRotation.premultiply(dragStep);
    };

    const onPointerDown = (e: PointerEvent) => {
      isDragging = true;
      isResetting = false;
      lastPointer = { x: e.clientX, y: e.clientY };
      dragVelocity.x = 0;
      dragVelocity.y = 0;
      renderer.domElement.setPointerCapture(e.pointerId);
      renderer.domElement.style.cursor = 'grabbing';
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!isDragging) return;
      const dx = e.clientX - lastPointer.x;
      const dy = e.clientY - lastPointer.y;
      lastPointer = { x: e.clientX, y: e.clientY };
      applyDrag(dx, dy);
      dragVelocity.x = dx;
      dragVelocity.y = dy;
    };
    const onPointerUp = (e: PointerEvent) => {
      isDragging = false;
      if (renderer.domElement.hasPointerCapture(e.pointerId)) {
        renderer.domElement.releasePointerCapture(e.pointerId);
      }
      renderer.domElement.style.cursor = 'grab';
    };
    const onDoubleClick = () => {
      isResetting = true;
      dragVelocity.x = 0;
      dragVelocity.y = 0;
    };

    if (interactive) {
      const canvas = renderer.domElement;
      canvas.style.cursor = 'grab';
      canvas.style.touchAction = 'none';
      canvas.addEventListener('pointerdown', onPointerDown);
      canvas.addEventListener('pointermove', onPointerMove);
      canvas.addEventListener('pointerup', onPointerUp);
      canvas.addEventListener('pointercancel', onPointerUp);
      canvas.addEventListener('dblclick', onDoubleClick);
    }

    // Rajadas de glitch em momentos aleatórios
    let glitchUntil = 0;
    let glitchStrength = 0;
    let nextGlitchAt = 3 + Math.random() * 5;

    const clock = new THREE.Clock();
    let frameId = 0;
    const animate = () => {
      frameId = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.1);
      const t = clock.elapsedTime;

      if (t >= nextGlitchAt) {
        glitchStrength = 0.4 + Math.random() * 0.6;
        glitchUntil = t + 0.08 + Math.random() * 0.18;
        nextGlitchAt = t + 6 + Math.random() * 8;
      }
      const glitching = t < glitchUntil;

      uniforms.uTime.value = t;
      colorRef.current.lerp(targetColorRef.current, Math.min(1, dt * 0.9));
      uniforms.uGlitch.value = glitching ? glitchStrength : 0;
      uniforms.uFlicker.value = glitching
        ? 0.5 + Math.random() * 0.5
        : 0.92 + Math.sin(t * 37) * 0.04 + (Math.random() < 0.02 ? -0.3 : 0);

      // Inércia depois de soltar e retorno suave após o duplo clique
      if (!isDragging && (Math.abs(dragVelocity.x) > 0.01 || Math.abs(dragVelocity.y) > 0.01)) {
        applyDrag(dragVelocity.x, dragVelocity.y);
        const damping = Math.pow(0.04, dt);
        dragVelocity.x *= damping;
        dragVelocity.y *= damping;
      }
      if (isResetting) {
        userRotation.slerp(identity, Math.min(1, dt * 6));
        if (userRotation.angleTo(identity) < 0.001) {
          userRotation.identity();
          isResetting = false;
        }
      }

      // Rolagem: giro horizontal rápido + um pouco de tombo/oscilação vertical;
      // ao terminar, o dado volta suavemente à posição
      if (rollingRef.current) {
        wasRolling = true;
        isResetting = false;
        // a velocidade é suavizada para não dar tranco quando o teste muda o ritmo
        rollSpeedNow += (rollSpeedRef.current - rollSpeedNow) * Math.min(1, dt * 8);
        rollTime += dt * rollSpeedNow;
        const wobble = (config.rollWobble ?? 0.45) * (0.4 + 0.6 * rollSpeedNow);
        rollEuler.set(
          rollTime * (config.rollFlip ?? 2.5) + Math.sin(rollTime * 11) * wobble,
          0,
          Math.cos(rollTime * 8) * wobble * 0.7,
        );
        userRotation.setFromEuler(rollEuler);
        spinAngle += dt * 16 * rollSpeedNow;
      } else if (wasRolling) {
        wasRolling = false;
        rollSpeedNow = 1;
        isResetting = true;
      }

      // O giro automático pausa enquanto o usuário segura o dado
      if (!isDragging) spinAngle += dt * (config.spin ?? 0.3);
      spinRotation.setFromAxisAngle(axisY, spinAngle);
      die.quaternion.copy(userRotation).multiply(spinRotation);
      die.position.y = Math.sin(t * 1.6) * 0.05;
      die.position.x = glitching ? (Math.random() - 0.5) * 0.08 * glitchStrength : 0;

      // O número acompanha só a posição do dado (não a rotação) e encara a câmera
      tilt.updateMatrixWorld(true);
      tilt.localToWorld(label.position.set(die.position.x, die.position.y + config.labelHeight, 0));
      label.quaternion.copy(camera.quaternion);

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(frameId);
      resizeObserver.disconnect();
      const canvas = renderer.domElement;
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerUp);
      canvas.removeEventListener('dblclick', onDoubleClick);
      geometry.dispose();
      edgesGeometry.dispose();
      labelGeometry.dispose();
      labelTexture.dispose();
      labelTextureRef.current = null;
      die.traverse((object) => {
        if (object instanceof THREE.Mesh || object instanceof THREE.LineSegments) {
          (object.material as THREE.Material).dispose();
        }
      });
      (label.material as THREE.Material).dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [sides, interactive, labelFontFamily]);

  return (
    <div
      ref={containerRef}
      className={`${interactive ? 'pointer-events-auto' : 'pointer-events-none'} ${className}`}
      aria-label={`d${sides}`}
    />
  );;
}
