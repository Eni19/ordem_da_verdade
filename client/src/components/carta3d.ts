// A carta de habilidade como objeto 3D: frente e verso foscos (a arte precisa ser vista
// inteira, sem reflexo por cima) e só um fio de brilho que anda com a inclinação. Usada na vitrine de habilidades (SkillCardPicker) e no ritual do NEX (nex/ritualCena).

import * as THREE from 'three';
import { CARD_H, CARD_W } from '@/components/skillCardCanvas';

// Um fio de luz fino que atravessa a carta conforme ela inclina
const FOIL_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const FOIL_FRAGMENT = /* glsl */ `
  uniform sampler2D uMask;
  uniform vec2 uTilt;
  uniform float uTime;
  uniform float uStrength;
  varying vec2 vUv;
  vec3 hue(float h) {
    return clamp(abs(mod(h * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0);
  }
  float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  void main() {
    float mask = texture2D(uMask, vUv).a;
    if (mask < 0.5) discard;
    float band = vUv.x * 1.3 + vUv.y * 0.9 + uTilt.x * 1.4 - uTilt.y * 0.9 + uTime * 0.04;
    vec3 rainbow = hue(fract(band));
    // reflexo diagonal mais forte que acompanha o mouse
    float sweep = smoothstep(0.2, 0.0, abs(vUv.x - vUv.y * 0.6 - 0.2 - uTilt.x * 0.9));
    float sparkle = step(0.998, hash(floor(vUv * 220.0) + floor(uTime * 3.0)));
    vec3 color = rainbow * sweep * 0.03 + vec3(sparkle) * 0.12;
    gl_FragColor = vec4(color * uStrength, 1.0);
  }
`;

export interface Carta3D {
  group: THREE.Group;
  front: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshLambertMaterial>;
  back: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshLambertMaterial>;
  foil: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  dispose: () => void;
}

/** `espessura` (na unidade da geometria) dá corpo à carta: a borda grossa de um adesivo recortado. */
export function criarCarta3D(
  geometry: THREE.PlaneGeometry,
  face: THREE.Texture,
  verso: THREE.Texture,
  { known = false, espessura = 0 }: { known?: boolean; espessura?: number } = {},
): Carta3D {
  const { width, height } = geometry.parameters;
  const folga = Math.max(0.003, espessura * 0.06);
  const front = new THREE.Mesh(
    geometry,
    new THREE.MeshLambertMaterial({
      map: face,
      transparent: true,
      alphaTest: 0.5,
      color: known ? new THREE.Color(0.55, 0.55, 0.55) : new THREE.Color(1, 1, 1),
    }),
  );
  front.position.z = espessura / 2;
  const back = new THREE.Mesh(
    geometry,
    new THREE.MeshLambertMaterial({ map: verso, transparent: true, alphaTest: 0.5 }),
  );
  back.rotation.y = Math.PI;
  back.position.z = -espessura / 2 - 0.004;
  const foil = new THREE.Mesh(
    geometry,
    new THREE.ShaderMaterial({
      vertexShader: FOIL_VERTEX,
      fragmentShader: FOIL_FRAGMENT,
      uniforms: {
        uMask: { value: face },
        uTilt: { value: new THREE.Vector2() },
        uTime: { value: 0 },
        uStrength: { value: known ? 0.15 : 1 },
      },
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  foil.position.z = espessura / 2 + folga;
  const group = new THREE.Group();
  group.add(front, back, foil);

  let corpo: THREE.Mesh<THREE.ExtrudeGeometry, THREE.MeshLambertMaterial> | undefined;
  if (espessura) {
    const x = width / 2 - espessura * 0.12;
    const y = height / 2 - espessura * 0.12;
    const r = (32 / CARD_W) * width;
    const forma = new THREE.Shape();
    forma.moveTo(-x + r, -y);
    forma.lineTo(x - r, -y).quadraticCurveTo(x, -y, x, -y + r);
    forma.lineTo(x, y - r).quadraticCurveTo(x, y, x - r, y);
    forma.lineTo(-x + r, y).quadraticCurveTo(-x, y, -x, y - r);
    forma.lineTo(-x, -y + r).quadraticCurveTo(-x, -y, -x + r, -y);
    const fundura = espessura - folga * 2;
    corpo = new THREE.Mesh(
      new THREE.ExtrudeGeometry(forma, { depth: fundura, bevelEnabled: false, curveSegments: 6 }),
      new THREE.MeshLambertMaterial({ color: 0xc2376a }),
    );
    corpo.position.z = -fundura / 2;
    group.add(corpo);
  }

  return {
    group,
    front,
    back,
    foil,
    dispose: () => {
      front.material.dispose();
      back.material.dispose();
      foil.material.dispose();
      corpo?.geometry.dispose();
      corpo?.material.dispose();
    },
  };
}

export const PROPORCAO_CARTA = CARD_H / CARD_W;
