import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { DEFAULT_DIE_CONFIG, DIE_CONFIG, prepareDieGeometry } from '@/components/HoloDie';
// Fonte rascunhada, de pincel, para os números das faces
const FACE_FONT = "'Caveat Brush', cursive";

/**
 * Dado em estilo carvão e nanquim (ink wash), com os números pintados em cada face:
 * - faces em aguada: tons pela luz + textura de papel; pigmento acumulado nas arestas;
 * - contorno de pincel seco: traços irregulares, com falhas, em vez de linhas lisas;
 * - névoa esfumaçada atrás do dado;
 * - na base, uma poça de tinta preta com respingos sobre uma mancha clara de papel.
 * Pode ser girado arrastando (duplo clique volta à posição inicial).
 */

interface InkDieProps {
  sides: number;
  className?: string;
  interactive?: boolean;
  // Tom do "papel" (as faces claras); o nanquim é sempre quase preto
  paperColor?: string;
}

// Ruído de valor 3D + fbm, compartilhado pelos shaders
const NOISE = /* glsl */ `
  float hash3(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
  float vnoise(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash3(i), hash3(i + vec3(1, 0, 0)), f.x), mix(hash3(i + vec3(0, 1, 0)), hash3(i + vec3(1, 1, 0)), f.x), f.y),
      mix(mix(hash3(i + vec3(0, 0, 1)), hash3(i + vec3(1, 0, 1)), f.x), mix(hash3(i + vec3(0, 1, 1)), hash3(i + vec3(1, 1, 1)), f.x), f.y),
      f.z);
  }
  float fbm(vec3 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 5; i++) { v += a * vnoise(p); p *= 2.03; a *= 0.5; }
    return v;
  }
`;

const DIE_VERTEX = /* glsl */ `
  attribute vec3 aBary;
  attribute vec3 aEdgeOff;
  varying vec3 vNormal;
  varying vec3 vPos;
  varying vec3 vBary;
  varying vec3 vEdgeOff;
  void main() {
    vNormal = normalize(mat3(modelMatrix) * normal);
    vPos = position;
    vBary = aBary;
    vEdgeOff = aEdgeOff;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const DIE_FRAGMENT = /* glsl */ `
  uniform vec3 uPaper;
  uniform vec3 uInk;
  uniform vec3 uLight;
  varying vec3 vNormal;
  varying vec3 vPos;
  varying vec3 vBary;
  varying vec3 vEdgeOff;
  ${NOISE}

  void main() {
    // Aguada: tom pela luz, quebrado por manchas de pigmento
    float diff = dot(normalize(vNormal), normalize(uLight)) * 0.5 + 0.5;
    float stain = fbm(vPos * 2.6) - 0.5;
    float wash = smoothstep(0.18, 0.95, diff + stain * 0.45);
    vec3 col = mix(uInk + 0.12, uPaper, wash);

    // Distância até uma aresta real da face (diagonais internas não contam)
    float d = min(min(vBary.x + vEdgeOff.x, vBary.y + vEdgeOff.y), vBary.z + vEdgeOff.z);

    // Pigmento que escorre e se acumula junto às arestas (borda molhada)
    float pool = (1.0 - smoothstep(0.0, 0.16 + stain * 0.08, d)) * 0.45;
    col = mix(col, uInk, pool);

    // Contorno de pincel seco: espessura irregular e falhas ao longo do traço
    float widthNoise = fbm(vPos * 6.0);
    float width = 0.03 + widthNoise * 0.05;
    float stroke = 1.0 - smoothstep(width, width + 0.012, d);
    float bristles = fbm(vec3(vPos.xy * 55.0, vPos.z * 55.0));
    float dry = smoothstep(0.32, 0.55, bristles + widthNoise * 0.35);
    col = mix(col, uInk, stroke * dry);

    // Grão do papel
    float grain = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
    col += (grain - 0.5) * 0.07;

    gl_FragColor = vec4(col, 1.0);
  }
`;

const PLANE_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

// Névoa de carvão que se move devagar atrás do dado
const SMOKE_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform vec3 uPaper;
  varying vec2 vUv;
  ${NOISE}
  void main() {
    vec2 p = vUv - 0.5;
    float r = length(p) * 2.0;
    float n = fbm(vec3(p * 3.0 + vec2(0.0, -uTime * 0.05), uTime * 0.08));
    float n2 = fbm(vec3(p * 6.0 - vec2(uTime * 0.03, 0.0), uTime * 0.12 + 7.0));
    float smoke = smoothstep(0.35, 0.85, n * 0.7 + n2 * 0.5) * (1.0 - smoothstep(0.35, 1.0, r));
    gl_FragColor = vec4(uPaper * 0.75, smoke * 0.45);
  }
`;

// Poça de tinta com respingos na base
const POOL_FRAGMENT = /* glsl */ `
  uniform vec3 uPaper;
  uniform vec3 uInk;
  uniform float uSeed;
  varying vec2 vUv;
  ${NOISE}

  float hash2(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1)) + uSeed) * 43758.5453); }

  void main() {
    vec2 p = vUv - 0.5;
    float r = length(p) * 2.0;
    float n = fbm(vec3(p * 4.0, uSeed));

    // Mancha clara de papel, de borda esfumaçada
    float paper = 1.0 - smoothstep(0.5, 0.9, r + (n - 0.5) * 0.45);

    // Poça de nanquim sob o dado, de contorno irregular (transborda além da base)
    float pool = 1.0 - smoothstep(0.5, 0.57, r + (n - 0.5) * 0.7);

    // Respingos: gotas aleatórias espalhadas ao redor
    vec2 cell = floor(vUv * 26.0);
    vec2 local = fract(vUv * 26.0) - 0.5;
    float chance = hash2(cell);
    vec2 offset = vec2(hash2(cell + 3.1), hash2(cell + 7.7)) - 0.5;
    float radius = 0.08 + hash2(cell + 1.7) * 0.28;
    float drop = (1.0 - smoothstep(radius, radius + 0.06, length(local - offset * 0.5)))
      * step(0.82, chance) * (1.0 - smoothstep(0.5, 0.95, r));
    // Escorridos finos saindo da poça
    float angle = atan(p.y, p.x);
    float rays = smoothstep(0.75, 0.95, vnoise(vec3(angle * 6.0, uSeed, 0.0)));
    float streak = rays * (1.0 - smoothstep(0.55, 0.8 + n * 0.15, r)) * step(0.45, r);

    float ink = clamp(max(max(pool, drop), streak), 0.0, 1.0);
    vec3 col = mix(uPaper * (0.7 + n * 0.25), uInk, ink);
    float alpha = max(paper * 0.4, ink);
    gl_FragColor = vec4(col, alpha);
  }
`;

// Número pintado numa face: o algarismo vem de um canvas e o shader quebra a
// borda com ruído (tinta que borra) e abre falhas de pincel seco no traço.
const FACE_NUMBER_FRAGMENT = /* glsl */ `
  uniform sampler2D uMap;
  uniform vec3 uInk;
  uniform float uSeed;
  varying vec2 vUv;
  ${NOISE}
  void main() {
    float a = texture2D(uMap, vUv).a;
    float n = fbm(vec3(vUv * 14.0, uSeed));
    float shape = smoothstep(0.38, 0.62, a + (n - 0.5) * 0.45);
    float bristles = fbm(vec3(vUv.x * 9.0, vUv.y * 70.0, uSeed + 3.0));
    float dry = smoothstep(0.3, 0.52, bristles + n * 0.25);
    float alpha = shape * mix(0.35, 0.95, dry);
    if (alpha < 0.01) discard;
    gl_FragColor = vec4(uInk, alpha);
  }
`;

interface DieFace {
  normal: THREE.Vector3;
  center: THREE.Vector3;
  area: number;
}

// Agrupa os triângulos coplanares em faces (centro ponderado pela área)
function collectFaces(geometry: THREE.BufferGeometry): DieFace[] {
  const pos = geometry.getAttribute('position');
  const faces: { normal: THREE.Vector3; weighted: THREE.Vector3; area: number }[] = [];
  for (let i = 0; i < pos.count; i += 3) {
    const a = new THREE.Vector3().fromBufferAttribute(pos, i);
    const b = new THREE.Vector3().fromBufferAttribute(pos, i + 1);
    const c = new THREE.Vector3().fromBufferAttribute(pos, i + 2);
    const cross = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a));
    const area = cross.length() / 2;
    const normal = cross.normalize();
    const centroid = new THREE.Vector3().add(a).add(b).add(c).divideScalar(3);
    if (normal.dot(centroid) < 0) normal.negate();
    let face = faces.find((f) => f.normal.dot(normal) > 0.999);
    if (!face) {
      face = { normal, weighted: new THREE.Vector3(), area: 0 };
      faces.push(face);
    }
    face.weighted.addScaledVector(centroid, area);
    face.area += area;
  }
  return faces.map((f) => ({ normal: f.normal, center: f.weighted.divideScalar(f.area), area: f.area }));
}

// Valores das faces: a de cima (ou a destacada) leva o máximo e as opostas somam n + 1
function assignFaceValues(faces: DieFace[], sides: number, highlightNormal: THREE.Vector3): number[] {
  const values = new Array<number>(faces.length).fill(0);
  const order = faces
    .map((f, i) => ({ i, score: highlightNormal.lengthSq() > 0 ? f.normal.dot(highlightNormal) : f.normal.y }))
    .sort((x, y) => y.score - x.score)
    .map((x) => x.i);
  let high = sides;
  let low = 1;
  for (const i of order) {
    if (values[i]) continue;
    values[i] = high--;
    const opposite = faces.findIndex((f, j) => !values[j] && f.normal.dot(faces[i].normal) < -0.999);
    if (opposite >= 0) values[opposite] = low++;
  }
  // Sem faces opostas (d4): os valores que sobraram já foram dados em sequência
  return values.map((v) => Math.max(1, Math.min(sides, v)));
}

// Desenha o algarismo (6 e 9 sublinhados nos dados maiores, para não confundir)
function drawFaceNumber(canvas: HTMLCanvasElement, value: number, sides: number) {
  const ctx = canvas.getContext('2d')!;
  const size = canvas.width;
  ctx.clearRect(0, 0, size, size);
  ctx.fillStyle = '#000';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const text = String(value);
  const fontSize = size * (text.length > 1 ? 0.6 : 0.74);
  ctx.font = `${fontSize}px ${FACE_FONT}`;
  ctx.filter = `blur(${size * 0.006}px)`;
  ctx.fillText(text, size / 2, size / 2 + fontSize * 0.04);
  if (sides >= 8 && (value === 6 || value === 9)) {
    const w = ctx.measureText(text).width;
    ctx.fillRect(size / 2 - w * 0.45, size / 2 + fontSize * 0.42, w * 0.9, fontSize * 0.08);
  }
  ctx.filter = 'none';
}

// Coordenadas baricêntricas por triângulo + marcação das arestas internas
// (diagonais entre triângulos coplanares, que não devem ganhar contorno)
function addEdgeAttributes(geometry: THREE.BufferGeometry) {
  const pos = geometry.getAttribute('position');
  const count = pos.count;
  const bary = new Float32Array(count * 3);
  const edgeOff = new Float32Array(count * 3);
  const key = (i: number) =>
    [pos.getX(i), pos.getY(i), pos.getZ(i)].map((v) => v.toFixed(3)).join(',');
  const edgeKey = (i: number, j: number) => [key(i), key(j)].sort().join('|');
  const normals: THREE.Vector3[] = [];
  const edges = new Map<string, number[]>();

  for (let t = 0; t < count / 3; t++) {
    const [a, b, c] = [t * 3, t * 3 + 1, t * 3 + 2];
    const va = new THREE.Vector3().fromBufferAttribute(pos, a);
    const vb = new THREE.Vector3().fromBufferAttribute(pos, b);
    const vc = new THREE.Vector3().fromBufferAttribute(pos, c);
    normals.push(new THREE.Vector3().subVectors(vb, va).cross(new THREE.Vector3().subVectors(vc, va)).normalize());
    for (const [i, j] of [[b, c], [a, c], [a, b]]) {
      const k = edgeKey(i, j);
      edges.set(k, [...(edges.get(k) ?? []), t]);
    }
  }

  const isInternal = (t: number, i: number, j: number) => {
    const shared = edges.get(edgeKey(i, j)) ?? [];
    return shared.some((other) => other !== t && normals[other].dot(normals[t]) > 0.999);
  };

  for (let t = 0; t < count / 3; t++) {
    const [a, b, c] = [t * 3, t * 3 + 1, t * 3 + 2];
    const off = [isInternal(t, b, c) ? 1 : 0, isInternal(t, a, c) ? 1 : 0, isInternal(t, a, b) ? 1 : 0];
    [a, b, c].forEach((v, k) => {
      bary.set([k === 0 ? 1 : 0, k === 1 ? 1 : 0, k === 2 ? 1 : 0], v * 3);
      edgeOff.set(off, v * 3);
    });
  }
  geometry.setAttribute('aBary', new THREE.BufferAttribute(bary, 3));
  geometry.setAttribute('aEdgeOff', new THREE.BufferAttribute(edgeOff, 3));
}

export default function InkDie({ sides, className = '', interactive = false, paperColor = '#d9d2c3' }: InkDieProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const paperRef = useRef(new THREE.Color(paperColor));
  const targetPaperRef = useRef(new THREE.Color(paperColor));

  useEffect(() => {
    targetPaperRef.current.set(paperColor);
  }, [paperColor]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setClearColor(0x000000, 0);
    container.appendChild(renderer.domElement);
    Object.assign(renderer.domElement.style, { width: '100%', height: '100%', display: 'block' });

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 20);
    camera.position.set(0, 2.4, 4.6);
    camera.lookAt(0, -0.1, 0);

    const config = DIE_CONFIG[sides] ?? DEFAULT_DIE_CONFIG;
    const { geometry, highlightNormal } = prepareDieGeometry(sides, config);
    const faces = collectFaces(geometry);
    const faceValues = assignFaceValues(faces, sides, highlightNormal);
    addEdgeAttributes(geometry);
    geometry.computeBoundingBox();
    const bottom = geometry.boundingBox!.min.y;

    const ink = new THREE.Color('#0b0a0a');
    const dieMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uPaper: { value: paperRef.current },
        uInk: { value: ink },
        uLight: { value: new THREE.Vector3(-0.6, 1.0, 0.7) },
      },
      vertexShader: DIE_VERTEX,
      fragmentShader: DIE_FRAGMENT,
    });
    const die = new THREE.Mesh(geometry, dieMaterial);
    const tilt = new THREE.Group();
    tilt.rotation.x = config.tilt;
    tilt.add(die);
    scene.add(tilt);

    // Números pintados em cada face (filhos do dado, giram junto)
    const numberGeometry = new THREE.PlaneGeometry(1, 1);
    const numberCanvases: HTMLCanvasElement[] = [];
    const numberTextures: THREE.CanvasTexture[] = [];
    const numberMaterials: THREE.ShaderMaterial[] = [];
    const sizeFactor = sides === 4 || sides === 8 || sides === 20 ? 0.62 : sides === 10 ? 0.58 : 0.66;
    faces.forEach((face, index) => {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 256;
      drawFaceNumber(canvas, faceValues[index], sides);
      const texture = new THREE.CanvasTexture(canvas);
      const material = new THREE.ShaderMaterial({
        uniforms: { uMap: { value: texture }, uInk: { value: ink }, uSeed: { value: index * 13.7 + 1 } },
        vertexShader: PLANE_VERTEX,
        fragmentShader: FACE_NUMBER_FRAGMENT,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      });
      const mesh = new THREE.Mesh(numberGeometry, material);
      // "Cima" do número: o vertical projetado na face; nas faces horizontais, para longe do usuário
      const n = face.normal;
      let up = new THREE.Vector3(0, 1, 0).addScaledVector(n, -n.y);
      if (up.lengthSq() < 0.01) up = new THREE.Vector3(0, 0, -1).addScaledVector(n, n.z);
      up.normalize();
      const right = new THREE.Vector3().crossVectors(up, n).normalize();
      mesh.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, up, n));
      mesh.position.copy(face.center).addScaledVector(n, 0.004);
      mesh.scale.setScalar(Math.sqrt(face.area) * sizeFactor);
      die.add(mesh);
      numberCanvases.push(canvas);
      numberTextures.push(texture);
      numberMaterials.push(material);
    });
    // Redesenha quando a fonte terminar de carregar
    let disposed = false;
    document.fonts?.load(`64px ${FACE_FONT}`).then(() => {
      if (disposed) return;
      numberCanvases.forEach((canvas, i) => {
        drawFaceNumber(canvas, faceValues[i], sides);
        numberTextures[i].needsUpdate = true;
      });
    }).catch(() => {});

    // Poça de tinta na base (deitada sob o dado)
    const poolGeometry = new THREE.PlaneGeometry(3.6, 3.6);
    const poolMaterial = new THREE.ShaderMaterial({
      uniforms: { uPaper: { value: paperRef.current }, uInk: { value: ink }, uSeed: { value: Math.random() * 100 } },
      vertexShader: PLANE_VERTEX,
      fragmentShader: POOL_FRAGMENT,
      transparent: true,
      depthWrite: false,
    });
    const pool = new THREE.Mesh(poolGeometry, poolMaterial);
    pool.rotation.x = -Math.PI / 2;
    pool.position.y = bottom - 0.01;
    pool.renderOrder = -1;
    // Poça desativada por enquanto (o d4 e o d6 pareciam afundar nela)
    // scene.add(pool);

    // Névoa atrás do dado
    const smokeUniforms = { uTime: { value: 0 }, uPaper: { value: paperRef.current } };
    const smokeGeometry = new THREE.PlaneGeometry(4.2, 4.2);
    const smokeMaterial = new THREE.ShaderMaterial({
      uniforms: smokeUniforms,
      vertexShader: PLANE_VERTEX,
      fragmentShader: SMOKE_FRAGMENT,
      transparent: true,
      depthWrite: false,
    });
    const smoke = new THREE.Mesh(smokeGeometry, smokeMaterial);
    smoke.position.set(0, 0.2, -1.6);
    smoke.lookAt(camera.position);
    smoke.renderOrder = -2;
    scene.add(smoke);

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

    // Giro lento + arrastar para girar (duplo clique volta ao início)
    const userRotation = new THREE.Quaternion();
    const spinRotation = new THREE.Quaternion();
    const identity = new THREE.Quaternion();
    const axisX = new THREE.Vector3(1, 0, 0);
    const axisY = new THREE.Vector3(0, 1, 0);
    const step = new THREE.Quaternion();
    const velocity = { x: 0, y: 0 };
    let spinAngle = 0;
    let dragging = false;
    let resetting = false;
    let last = { x: 0, y: 0 };
    const applyDrag = (dx: number, dy: number) => {
      userRotation.premultiply(step.setFromAxisAngle(axisY, dx * 0.012));
      userRotation.premultiply(step.setFromAxisAngle(axisX, dy * 0.012));
    };
    const onDown = (e: PointerEvent) => {
      dragging = true;
      resetting = false;
      last = { x: e.clientX, y: e.clientY };
      velocity.x = velocity.y = 0;
      renderer.domElement.setPointerCapture(e.pointerId);
      renderer.domElement.style.cursor = 'grabbing';
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = e.clientX - last.x;
      const dy = e.clientY - last.y;
      last = { x: e.clientX, y: e.clientY };
      applyDrag(dx, dy);
      velocity.x = dx;
      velocity.y = dy;
    };
    const onUp = (e: PointerEvent) => {
      dragging = false;
      if (renderer.domElement.hasPointerCapture(e.pointerId)) renderer.domElement.releasePointerCapture(e.pointerId);
      renderer.domElement.style.cursor = 'grab';
    };
    const onDouble = () => {
      resetting = true;
      velocity.x = velocity.y = 0;
    };
    const canvas = renderer.domElement;
    if (interactive) {
      canvas.style.cursor = 'grab';
      canvas.style.touchAction = 'none';
      canvas.addEventListener('pointerdown', onDown);
      canvas.addEventListener('pointermove', onMove);
      canvas.addEventListener('pointerup', onUp);
      canvas.addEventListener('pointercancel', onUp);
      canvas.addEventListener('dblclick', onDouble);
    }

    const clock = new THREE.Clock();
    let frameId = 0;
    const animate = () => {
      frameId = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.1);
      smokeUniforms.uTime.value = clock.elapsedTime;
      paperRef.current.lerp(targetPaperRef.current, Math.min(1, dt * 1.5));

      if (!dragging && (Math.abs(velocity.x) > 0.01 || Math.abs(velocity.y) > 0.01)) {
        applyDrag(velocity.x, velocity.y);
        const damping = Math.pow(0.04, dt);
        velocity.x *= damping;
        velocity.y *= damping;
      }
      if (resetting) {
        userRotation.slerp(identity, Math.min(1, dt * 6));
        if (userRotation.angleTo(identity) < 0.001) {
          userRotation.identity();
          resetting = false;
        }
      }
      if (!dragging) spinAngle += dt * (config.spin ?? 0.3) * 0.6;
      spinRotation.setFromAxisAngle(axisY, spinAngle);
      die.quaternion.copy(userRotation).multiply(spinRotation);
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(frameId);
      resizeObserver.disconnect();
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onUp);
      canvas.removeEventListener('dblclick', onDouble);
      disposed = true;
      numberTextures.forEach((t) => t.dispose());
      numberMaterials.forEach((m) => m.dispose());
      numberGeometry.dispose();
      geometry.dispose();
      poolGeometry.dispose();
      smokeGeometry.dispose();
      dieMaterial.dispose();
      poolMaterial.dispose();
      smokeMaterial.dispose();
      renderer.dispose();
      canvas.remove();
    };
  }, [sides, interactive]);

  return (
    <div
      ref={containerRef}
      className={`${interactive ? 'pointer-events-auto' : 'pointer-events-none'} ${className}`}
      aria-label={`d${sides}`}
      style={{
        // Esfuma as bordas do canvas para a névoa não formar um quadro
        maskImage: 'radial-gradient(closest-side, #000 62%, transparent 100%)',
        WebkitMaskImage: 'radial-gradient(closest-side, #000 62%, transparent 100%)',
      }}
    />
  );
}
