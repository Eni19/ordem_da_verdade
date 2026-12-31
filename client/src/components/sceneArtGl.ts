// Arte das cenas em three.js: a imagem de referência do autor, com uma linha vermelha separada do
// resto por um script Python (scripts/furtividade/arte.py, scripts/perseguicao/arte.py) para cada
// parte se mover sozinha.
// - a linha é a reserva do jogador: ferve como rabisco (~8 trocas/s), treme, brilha na cor tema e
//   tem um pulso que a percorre. Dado perdido apaga um trecho, da ponta para a origem; dado ganho
//   desenha de volta. Furtividade: o rato em volta da figura. Perseguição: os brônquios;
// - o resto da imagem é o perigo, e se deforma. Furtividade: a boca se fecha e, descoberto, grita.
//   Perseguição: o pulmão respira, cada vez mais rápido e murcho, até ficar sem fôlego;
// - por cima, o idioma da ficha: formação holográfica ao abrir, contorno em rabisco, rasgos,
//   separação de cor e linhas finas.
// O canvas é transparente: o fundo é o do quadro. Tempo real (delta), não contagem de quadros.
// Sem WebGL, createSceneArt devolve null.

import * as THREE from 'three';

export type ArteId = 'furtividade' | 'perseguicao';

interface Arte {
  largura: number;
  altura: number;
  /** centro da formação e do eco (uv da imagem, y para cima) */
  meio: [number, number];
  /** quanto da imagem fica aceso, para a linha saltar */
  brilho: number;
  /** ciclos da respiração por segundo: em calma e no limite */
  ritmo: [number, number];
  /** GLSL: vec2 deforma(vec2 u) move a imagem; float acende(vec2 u) diz o que pulsa em vermelho no limite */
  glsl: string;
}

const ARTES: Record<ArteId, Arte> = {
  furtividade: {
    largura: 555,
    altura: 820,
    meio: [0.47, 0.56],
    brilho: 0.86,
    ritmo: [0.25, 0.25],
    glsl: /* glsl */ `
      // dentes de cima e de baixo andam; a figura, no meio, fica parada
      vec2 deforma(vec2 u) {
        float cima = smoothstep(0.715, 0.81, u.y);
        float baixo = 1.0 - smoothstep(0.16, 0.24, u.y);
        float fecha = 0.004 * sin(uFase) + 0.028 * uPerigo * (1.0 - uLimite)
          - uLimite * (0.028 + 0.006 * sin(uTime * 31.0));
        u.y += fecha * (cima - baixo);
        return u;
      }
      float acende(vec2 u) { return smoothstep(0.2, 0.3, abs(u.y - 0.5)); }
    `,
  },
  perseguicao: {
    largura: 650,
    altura: 720,
    meio: [0.5, 0.5],
    brilho: 0.8,
    ritmo: [0.28, 1.1],
    glsl: /* glsl */ `
      // os pulmões enchem e murcham a partir de onde os brônquios entram; a traqueia fica parada
      vec2 deforma(vec2 u) {
        vec2 raiz = vec2(0.5, 0.6);
        float ar = 0.028 * sin(uFase) * (1.0 + 0.5 * uPerigo) * (1.0 - 0.75 * uLimite);
        float murcha = 0.05 * uPerigo + 0.05 * uLimite - 0.006 * uLimite * sin(uTime * 27.0);
        float pulmao = smoothstep(0.04, 0.16, abs(u.x - 0.5) + max(0.0, 0.55 - u.y) * 0.3);
        vec2 d = u - raiz;
        return u - d * (ar - murcha) * pulmao;
      }
      float acende(vec2 u) { return 1.0; }
    `,
  },
};

const pasta = (arte: ArteId) => `/${arte}`;
export const imagemParada = (arte: ArteId) => `${pasta(arte)}/parada.webp`;

const vertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy * 2.0, 0.0, 1.0);
  }
`;

const fragmentShader = (arte: Arte) => /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  uniform sampler2D uCena;
  uniform sampler2D uDados;  // R = linha, G = posição nela (0 origem, 1 ponta), B = forma, para o contorno
  uniform vec4 uFig;         // retângulo da imagem no canvas (uv): x0, y0 (embaixo), largura, altura
  uniform vec2 uRes;
  uniform float uTime;
  uniform float uBoil;
  uniform float uForm;
  uniform float uVida;       // quanto da linha está desenhado (0..1)
  uniform float uPerigo;
  uniform float uLimite;     // sem dados: descoberto, sem fôlego
  uniform float uFase;       // da respiração
  uniform float uGanho;      // ganhou dado (decai)
  uniform float uHit;        // perdeu dado (decai)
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

  vec2 toImg(vec2 q) { return (q - uFig.xy) / uFig.zw; }
  float cabe(vec2 u) { return step(0.0, u.x) * step(u.x, 1.0) * step(0.0, u.y) * step(u.y, 1.0); }

  ${arte.glsl}
  vec4 cena(vec2 q) {
    vec2 u = deforma(toImg(q));
    vec4 c = texture2D(uCena, u) * cabe(u);
    return vec4(c.rgb * c.a, c.a);
  }
  float forma(vec2 q) {
    vec2 u = deforma(toImg(q));
    return texture2D(uDados, u).b * cabe(u);
  }
  // os brônquios respiram junto com o pulmão; o rato não acompanha a boca
  vec2 linhaUv(vec2 q) { return ${arte === ARTES.perseguicao ? 'deforma(toImg(q))' : 'toImg(q)'}; }
  // a linha, engrossada para o tamanho do quadro
  float risco(vec2 q, vec2 px) {
    vec2 u = linhaUv(q);
    vec2 d = px / uFig.zw * 0.5;
    float m = texture2D(uDados, u).r;
    m = max(m, texture2D(uDados, u + vec2(d.x, d.y)).r);
    m = max(m, texture2D(uDados, u + vec2(-d.x, d.y)).r);
    m = max(m, texture2D(uDados, u + vec2(d.x, -d.y)).r);
    m = max(m, texture2D(uDados, u - d).r);
    return smoothstep(0.25, 0.7, m) * cabe(u);
  }

  void main() {
    vec2 q = vUv;
    vec2 px = 1.0 / uRes;
    vec2 asp = vec2(uRes.x / uRes.y, 1.0);
    float t = uTime;
    vec2 meio = uFig.xy + vec2(${arte.meio.map((v) => v.toFixed(3)).join(', ')}) * uFig.zw;

    // ---------- formação, a partir da figura ----------
    float formed = 1.0, fedge = 0.0, n = 0.5;
    vec2 r = vec2(0.5);
    if (uForm < 1.0) {
      vec2 p = q * 1.6;
      vec2 w = vec2(fbm(p * 1.8 + vec2(0.0, t * 0.05)), fbm(p * 1.8 + vec2(5.2, 1.3) - t * 0.04));
      r = vec2(fbm(p * 2.2 + 3.5 * w + vec2(1.7, 9.2) + t * 0.06), fbm(p * 2.2 + 3.5 * w + vec2(8.3, 2.8) - t * 0.05));
      n = fbm(p * 2.6 + 3.0 * r);
      float depth = 0.1 + 0.8 * clamp(length((q - meio) * asp) * 1.2, 0.0, 1.0);
      float front = uForm * 1.4 - 0.2 - (n - 0.5) * 0.45;
      formed = smoothstep(depth - 0.14, depth + 0.14, front);
      fedge = 1.0 - abs(formed * 2.0 - 1.0);
      q += (r - 0.5) * 0.3 * (1.0 - formed) * (1.0 - formed);
    }

    // ---------- rasgos por faixa ----------
    float forca = 0.2 + 0.5 * uPerigo + 1.0 * uLimite + 2.5 * uHit;
    float row = floor(q.y * 110.0);
    float tick = floor(t * 6.0);
    float tear = step(1.0 - 0.02 * forca, hash(vec2(row, tick)));
    q.x += (hash(vec2(row, tick + 7.0)) - 0.5) * 0.06 * tear;
    // no limite, sacode a imagem inteira
    q += (vec2(hash(vec2(floor(t * 24.0), 1.0)), hash(vec2(floor(t * 24.0), 2.0))) - 0.5) * 3.0 * px * uLimite;

    // ---------- a imagem, um pouco apagada para a linha saltar ----------
    float split = 0.0012 + 0.004 * tear + 0.01 * uHit + 0.004 * uLimite;
    vec4 c = cena(q);
    vec4 cr = cena(q + vec2(split, 0.0));
    vec4 cb = cena(q - vec2(split, 0.0));
    vec3 col = vec3(cr.r, c.g, cb.b) * ${arte.brilho.toFixed(2)};
    float alpha = max(c.a, max(cr.a, cb.a));
    float aceso = forma(q) * acende(toImg(q));
    col = mix(col, col * mix(vec3(1.0), uAccent * 1.5 + 0.35, 0.7), aceso * uLimite * (0.6 + 0.4 * sin(t * 18.0)));

    // ---------- ecos: a forma se repete para fora ----------
    if (uLimite > 0.01) {
      for (int k = 0; k < 3; k++) {
        float fase = fract(t * 0.9 + float(k) / 3.0);
        vec2 e = meio + (q - meio) / (1.0 + 0.3 * fase);
        float anel = forma(e) * (1.0 - forma(meio + (q - meio) / (1.02 + 0.3 * fase)));
        anel *= acende(toImg(e)) * (1.0 - fase) * uLimite * 0.8 * (1.0 - aceso);
        col = mix(col, uAccent, anel);
        alpha = max(alpha, anel);
      }
    }

    // ---------- contorno em rabisco ----------
    float seed = uBoil;
    vec2 sq = q + (vec2(noise(q * 18.0 + seed), noise(q * 18.0 + seed + 17.0)) - 0.5) * 5.0 * px;
    float borda = 0.0;
    for (int k = 0; k < 8; k++) {
      float ang = float(k) * 0.785398;
      borda = max(borda, step(0.5, forma(sq + vec2(cos(ang), sin(ang)) * 1.5 * px)));
    }
    borda *= 1.0 - step(0.5, forma(sq));
    float trecho = smoothstep(0.35, 0.5, noise(q * 5.0 + vec2(seed * 0.37, seed * 0.21)));
    float b1 = borda * trecho * 0.7;
    col = mix(col, vec3(0.95), b1);
    alpha = max(alpha, b1);

    // ---------- a linha ----------
    float ordem = texture2D(uDados, linhaUv(q)).g;
    float cabeca = 1.0 - smoothstep(0.0, 0.3, ordem);       // a origem treme mais
    float tremor = 1.3 + 0.9 * cabeca + 3.5 * uPerigo + 5.0 * uHit;
    vec2 w1 = (vec2(noise(q * 22.0 + seed), noise(q * 22.0 + seed + 11.0)) - 0.5) * tremor * px;
    vec2 w2 = (vec2(noise(q * 11.0 + seed * 1.7), noise(q * 11.0 + seed * 1.7 + 31.0)) - 0.5) * (tremor * 2.2 + 2.0) * px;
    float inteiro = 1.0 - smoothstep(uVida - 0.02, uVida + 0.02, ordem + (noise(q * 40.0) - 0.5) * 0.05);
    float traco = risco(q + w1, px);
    float solto = risco(q + w2 + vec2(1.5, -1.0) * px, px) * mix(0.4, 0.15, cabeca);
    // o rastro do trecho apagado continua ali, quase invisível
    float fantasma = 0.1 * (1.0 - 0.7 * uLimite);
    float corre = exp(-pow((fract(ordem - t * 0.45) - 0.5) * 9.0, 2.0)); // pulso da origem à ponta
    float frente = exp(-pow((ordem - uVida) * 30.0, 2.0)) * step(0.02, uVida) * step(uVida, 0.99);
    float acende = clamp(0.35 * corre + 0.6 * frente + uGanho, 0.0, 1.0);
    float halo = texture2D(uDados, linhaUv(q), 3.0).r * 0.6 + texture2D(uDados, linhaUv(q), 4.5).r * 0.9;
    halo *= inteiro * cabe(linhaUv(q)) * (0.7 + 0.5 * corre + 0.9 * uGanho);
    halo *= 0.6 - 0.25 * cabeca;
    col += uAccent * halo;
    alpha = max(alpha, clamp(halo, 0.0, 1.0));
    float l2 = solto * mix(fantasma, 1.0, inteiro);
    col = mix(col, mix(uAccent, vec3(1.0), 0.25), l2);
    alpha = max(alpha, l2);
    float l1 = traco * mix(fantasma, 1.0, inteiro);
    col = mix(col, mix(uAccent, vec3(1.0), 0.75 * acende), l1);
    alpha = max(alpha, l1);

    col = mix(col, uAccent * alpha, uHit * 0.22);

    // ---------- linhas finas, só sobre a imagem ----------
    float lineRow = floor(gl_FragCoord.y / 7.0);
    float scan = step(0.86, fract(gl_FragCoord.y / 7.0));
    vec3 lineCol = hash(vec2(lineRow, 2.0)) > 0.8 ? vec3(1.0, 0.1, 0.2) : vec3(0.3, 1.0, 0.3);
    float lineOn = step(0.55, hash(vec2(lineRow, floor(t * 2.0))));
    col = mix(col, lineCol * alpha, scan * lineOn * (0.05 + 0.05 * forca));

    // ---------- o fluido da formação: só em volta da imagem, e some ----------
    if (formed < 1.0) {
      float veins = smoothstep(0.6, 1.0, sin(n * 24.0 + r.x * 6.0) * 0.5 + 0.5);
      vec3 holo = mix(film(n * 1.4 + r.y * 0.8 + t * 0.04), uAccent, 0.18);
      vec3 fora = mix(vec3(0.03, 0.02, 0.03) + veins * vec3(0.62, 0.6, 0.7) * 0.25 * smoothstep(0.35, 0.8, n), holo * 0.8, fedge * 0.7);
      float nuvem = (1.0 - formed) * smoothstep(0.6, 0.25, length((vUv - meio) * asp)) * 0.95;
      float mostra = max(formed, 0.35 * fedge);
      col = mix(col, col * 0.6 + holo * 0.6 * alpha, (1.0 - formed) * 0.9) * mostra;
      alpha *= mostra;
      col += fora * nuvem * (1.0 - alpha);
      alpha += nuvem * (1.0 - alpha);
    }

    alpha = clamp(alpha, 0.0, 1.0);
    gl_FragColor = vec4(clamp(col, 0.0, alpha), alpha);
  }
`;

export interface SceneArtGl {
  /** reserva: 1 = inteira, 0 = nenhum dado; limite: descoberto ou sem fôlego. */
  setEstado: (estado: { reserva: number; limite: boolean }) => void;
  pulso: (tipo: 'ganhou' | 'perdeu') => void;
  destroy: () => void;
}

export function createSceneArt(host: HTMLElement, id: ArteId): SceneArtGl | null {
  const arte = ARTES[id];
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true, premultipliedAlpha: true });
  } catch {
    return null;
  }
  renderer.setClearColor(0x000000, 0);
  Object.assign(renderer.domElement.style, {
    position: 'absolute',
    inset: '0',
    width: '100%',
    height: '100%',
    display: 'block',
  });
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const uniforms = {
    uCena: { value: null as THREE.Texture | null },
    uDados: { value: null as THREE.Texture | null },
    uFig: { value: new THREE.Vector4(0, 0, 1, 1) },
    uRes: { value: new THREE.Vector2(1, 1) },
    uTime: { value: 0 },
    uBoil: { value: 0 },
    uFase: { value: 0 },
    uForm: { value: 0 },
    uVida: { value: 0 },
    uPerigo: { value: 0 },
    uLimite: { value: 0 },
    uGanho: { value: 0 },
    uHit: { value: 0 },
    uAccent: { value: new THREE.Color('#ff1744') },
  };
  // saída pré-multiplicada: escreve direto, sem misturar
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader: fragmentShader(arte),
    depthTest: false,
    transparent: true,
    blending: THREE.NoBlending,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material);
  mesh.frustumCulled = false;
  scene.add(mesh);

  const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  let disposed = false;
  let pronta = false;
  let time = 0;
  let form = reduceMotion ? 1 : 0;
  let alvo = { reserva: 1, limite: 0 };
  let vida = 0;
  let perigo = 0;
  let limite = 0;
  let fase = 0;
  let ganho = 0;
  let hit = 0;
  let corLida = -1;
  let last = performance.now();
  let raf = 0;
  let visible = true;

  const loader = new THREE.TextureLoader();
  const texturas: THREE.Texture[] = [];
  void Promise.all([loader.loadAsync(`${pasta(id)}/cena.webp`), loader.loadAsync(`${pasta(id)}/dados.webp`)])
    .then(([cena, dados]) => {
      texturas.push(cena, dados);
      if (disposed) {
        texturas.forEach((tex) => tex.dispose());
        return;
      }
      texturas.forEach((tex) => {
        tex.colorSpace = THREE.NoColorSpace;
      });
      cena.minFilter = THREE.LinearFilter;
      cena.generateMipmaps = false;
      dados.minFilter = THREE.LinearMipmapLinearFilter; // os níveis borrados viram o brilho da linha
      uniforms.uCena.value = cena;
      uniforms.uDados.value = dados;
      pronta = true;
    })
    .catch(() => undefined);

  const resize = () => {
    const w = host.clientWidth;
    const h = host.clientHeight;
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    renderer.setSize(w, h, false);
    const escala = Math.min(w / arte.largura, h / arte.altura);
    const fw = (arte.largura * escala) / w;
    const fh = (arte.altura * escala) / h;
    uniforms.uFig.value.set((1 - fw) / 2, (1 - fh) / 2, fw, fh);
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
    if (!visible || !pronta) {
      last = now;
      return;
    }
    // parada, a cena só respira: 30 quadros por segundo bastam
    const calmo =
      form >= 1 && ganho < 0.02 && hit < 0.02 && Math.abs(alvo.reserva * 1.06 - vida) < 0.004 &&
      Math.abs(1 - alvo.reserva - perigo) < 0.004 && Math.abs(alvo.limite - limite) < 0.004;
    if (calmo && now - last < 1000 / 30 - 2) return;
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    time += dt;
    // a cor tema muda no Pavor: relê uma vez por segundo
    if (corLida < 0 || time - corLida > 1) {
      corLida = time;
      const cor = getComputedStyle(host).getPropertyValue('--primary').trim();
      if (cor) uniforms.uAccent.value.setStyle(cor, THREE.LinearSRGBColorSpace);
    }
    form = Math.min(1, form + dt / 2.2);
    const k = 1 - Math.exp(-dt * 3);
    // a linha só começa a ser desenhada quando a imagem já apareceu; a folga cobre a ponta dela
    const vidaAlvo = form > 0.6 ? alvo.reserva * 1.06 : 0;
    vida += (vidaAlvo - vida) * (1 - Math.exp(-dt * 2.2));
    perigo += (1 - alvo.reserva - perigo) * k;
    limite += (alvo.limite - limite) * k;
    fase += dt * Math.PI * 2 * (arte.ritmo[0] + (arte.ritmo[1] - arte.ritmo[0]) * perigo);
    ganho *= Math.exp(-dt * 2);
    hit *= Math.exp(-dt * 3.5);
    uniforms.uTime.value = reduceMotion ? 0 : time;
    uniforms.uBoil.value = reduceMotion ? 0 : Math.floor(time * 8);
    uniforms.uForm.value = form;
    uniforms.uVida.value = vida;
    uniforms.uPerigo.value = perigo;
    uniforms.uLimite.value = limite;
    uniforms.uFase.value = reduceMotion ? 0 : fase;
    uniforms.uGanho.value = reduceMotion ? 0 : ganho;
    uniforms.uHit.value = reduceMotion ? 0 : hit;
    renderer.render(scene, camera);
  };
  raf = requestAnimationFrame(frame);

  return {
    setEstado({ reserva, limite: l }) {
      alvo = { reserva: Math.max(0, Math.min(1, reserva)), limite: l ? 1 : 0 };
    },
    pulso(tipo) {
      if (tipo === 'ganhou') ganho = 1;
      else hit = 1;
    },
    destroy() {
      disposed = true;
      cancelAnimationFrame(raf);
      resizeObserver.disconnect();
      intersection.disconnect();
      material.dispose();
      mesh.geometry.dispose();
      texturas.forEach((tex) => tex.dispose());
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    },
  };
}
