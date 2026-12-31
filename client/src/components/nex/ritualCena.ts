// A cena 3D do ritual: o círculo do painel se deita como um altar e as cartas do elemento se levantam
// das luas dele. Ao aprender, o círculo carrega a carta, ela estoura em luz e volta para o marco.
//
// A câmera é posta de modo que, em z = 0, uma unidade vale um pixel do painel. Por isso o círculo 3D
// começa exatamente em cima do círculo em SVG. Tudo anda por tempo real, nunca por quadro.

import * as THREE from 'three';
import { criarCarta3D, PROPORCAO_CARTA, type Carta3D } from '@/components/carta3d';
import { ensureCardFonts, ensureCardImages, faceGuardada, respiro, versoGuardado } from '@/components/skillCardCanvas';
import type { SkillCardModel } from '@/utils/skillCards';
import { ALTURA, CX, CY, LARGURA, RAIO_LUAS, desenharCirculo, posicaoDoMarco } from './circulo';
import { criarFaiscas } from './faiscas';

export interface CartaDaCena {
  card: SkillCardModel;
  grupo: string;
  tomada: boolean;
}

interface Opcoes {
  palco: HTMLElement;
  tela: HTMLCanvasElement;
  faiscas: HTMLCanvasElement;
  /** O círculo em SVG: de onde a cena sai e para onde volta. */
  base: HTMLElement;
  cartas: CartaDaCena[];
  foco: number;
  marco: number;
  valor: number;
  parado: boolean;
  /** Esconde ou devolve o círculo em SVG. */
  onCirculo: (visivel: boolean) => void;
  /** As cartas estão de pé: o texto pode entrar. */
  onAberta: () => void;
  onEstouro: () => void;
  onVoltar: () => void;
  onFim: () => void;
  onEscolherCarta: (i: number) => void;
}

const FOV = 35;
/** Quanto o círculo se deita (90° = de lado). */
const DEITADO = THREE.MathUtils.degToRad(75);
/** Uma lua por carta. */
const PASSO = Math.PI / 5;
const ESPESSURA = 0.022; // da largura da carta

// abertura (s)
const DEITA = 0.45;
const DEITA_FIM = 1.75;
const PRIMEIRA_CARTA = 1.35;
const ENTRE_CARTAS = 0.13;
const TEXTO = 1.95;
// recompensa (s)
const CARREGA = 0.75;
const ESTOURO = 1.85;
const VOLTA = 3.3;
const DURA_VOLTA = 1.15;

const limitar = (v: number) => Math.max(0, Math.min(1, v));
const entre = (a: number, b: number, t: number) => a + (b - a) * t;
const suave = (de: number, ate: number, t: number) => {
  const p = limitar((t - de) / (ate - de));
  return p < 0.5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2;
};
const ENERGIA_CALMA = 0.16;
const chega = (p: number) => 1 - (1 - limitar(p)) ** 3;

// ---------- texturas ----------

let arte: Promise<HTMLImageElement> | undefined;

const carregarArte = () =>
  (arte ??= new Promise((ok, erro) => {
    const img = new Image();
    img.onload = () => ok(img);
    img.onerror = () => {
      arte = undefined;
      erro(new Error('rituais.png não carregou'));
    };
    img.src = '/rituais.png';
  }));

export async function facesDasCartas(cartas: CartaDaCena[]): Promise<HTMLCanvasElement[]> {
  await Promise.all([ensureCardFonts(), ensureCardImages(cartas.map((c) => c.card))]);
  const lista: HTMLCanvasElement[] = [];
  for (const { card, tomada } of cartas) {
    const antes = performance.now();
    lista.push(faceGuardada(card, tomada));
    if (performance.now() - antes > 2) await respiro(); // uma por vez, para não travar a animação do anel
  }
  versoGuardado();
  return lista;
}

/** Adianta o que é pesado enquanto o anel ainda está acendendo. */
export const prepararRitual = (cartas: CartaDaCena[]) =>
  Promise.all([facesDasCartas(cartas), carregarArte()]).catch(() => undefined);

function brilhoRadial(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.3, 'rgba(255,255,255,0.42)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  return canvas;
}

export type RitualCena = ReturnType<typeof criarRitualCena>;

/** Lança erro se o navegador não der um contexto WebGL. */
export function criarRitualCena(op: Opcoes) {
  const { palco, cartas, base } = op;
  const renderer = new THREE.WebGLRenderer({ canvas: op.tela, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.98;
  const faiscas = criarFaiscas(op.faiscas);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 10, 6000);
  // a cena é medida em pixels: luz sem queda por distância
  scene.add(new THREE.AmbientLight(0xffffff, 0.75));
  const principal = new THREE.DirectionalLight(0xfff1e0, 1.7);
  const contraluz = new THREE.PointLight(0xe0245e, 1.4, 0, 0);
  const elemento = new THREE.PointLight(0xffffff, 1.2, 0, 0);
  scene.add(principal, principal.target, contraluz, elemento);

  const lixo: Array<{ dispose: () => void }> = [];
  const guardar = <T extends { dispose: () => void }>(x: T) => (lixo.push(x), x);
  const textura = (canvas: HTMLCanvasElement) => {
    const t = guardar(new THREE.CanvasTexture(canvas));
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = renderer.capabilities.getMaxAnisotropy();
    return t;
  };

  // ---------- medidas ----------
  const m = { w: 1, h: 1, carta: 1, altura: 1, raio: 1, chao: 0, yCarta: 0, circulo: { x: 0, y: 0, largura: 1 } };
  const mundoY = (py: number) => m.h / 2 - py;
  const mundoX = (px: number) => px - m.w / 2;
  const medir = () => {
    m.w = palco.clientWidth;
    m.h = palco.clientHeight;
    Object.assign(m, medidasDoRitual(m.w, m.h));
    const p = palco.getBoundingClientRect();
    const b = base.getBoundingClientRect();
    m.circulo = { x: b.left - p.left + b.width / 2, y: b.top - p.top + b.height / 2, largura: b.width };
    renderer.setSize(m.w, m.h, false);
    faiscas.medir(m.w, m.h);
    camera.aspect = m.w / Math.max(1, m.h);
    camera.position.set(0, 0, m.h / 2 / Math.tan(THREE.MathUtils.degToRad(FOV / 2)));
    camera.updateProjectionMatrix();
  };
  medir();
  const observador = new ResizeObserver(medir);
  observador.observe(palco);
  observador.observe(base);

  // ---------- objetos ----------
  const altar = new THREE.Group(); // inclina
  const giravel = new THREE.Group(); // gira no próprio plano
  altar.add(giravel);
  scene.add(altar);
  const geoArte = guardar(new THREE.PlaneGeometry(1, ALTURA / LARGURA));
  const geoCarta = guardar(new THREE.PlaneGeometry(1, PROPORCAO_CARTA));
  const radial = textura(brilhoRadial());
  const luz = (cor: string) =>
    guardar(new THREE.MeshBasicMaterial({ map: radial, color: cor, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  const geoLuz = guardar(new THREE.PlaneGeometry(1, 1));
  const clarao = new THREE.Mesh(geoLuz, luz('#ffffff'));
  const poca = new THREE.Mesh(geoLuz, luz('#ffffff')); // luz na lua da carta em foco
  poca.position.z = 1;
  altar.add(poca);
  scene.add(clarao);
  const geoOnda = guardar(new THREE.RingGeometry(0.94, 1, 96));
  const ondas = [0, 0.16].map((atraso) => {
    const onda = new THREE.Mesh(
      geoOnda,
      guardar(new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })),
    );
    onda.userData.atraso = atraso;
    scene.add(onda);
    return onda;
  });

  interface Peca extends Carta3D {
    viva: number; // 0 = deitada na lua, 1 = de pé
    espera: number;
  }
  const pecas: Peca[] = [];
  let desenho: THREE.MeshBasicMaterial | undefined;
  let aceso: THREE.MeshBasicMaterial | undefined;

  // ---------- estado ----------
  type Fase = 'preparando' | 'abrindo' | 'premio' | 'fechando' | 'fim';
  const s = {
    fase: 'preparando' as Fase,
    t: 0,
    foco: op.foco,
    pos: op.foco,
    escolhida: -1,
    giro: 0,
    energia: 0,
    avisouTexto: false,
    estourou: false,
    voltando: false,
    devolveu: false,
    dePonto: new THREE.Vector3(),
    deEscala: 1,
  };
  const ponteiro = new THREE.Vector2();
  const inclina = new THREE.Vector2();
  const grupoDoFoco = () => cartas[s.foco].grupo;
  const cor = new THREE.Color(cartas[s.foco].card.color);
  const corAlvo = new THREE.Color(cartas[s.foco].card.color);

  /** Dá as cartas do elemento em foco, uma depois da outra a partir da que está na frente. */
  const darCartas = (atraso: number) =>
    pecas.forEach((p, i) => {
      if (cartas[i].grupo === grupoDoFoco()) p.espera = p.viva > 0 ? 0 : atraso + Math.abs(i - s.foco) * ENTRE_CARTAS;
    });

  let desmontada = false;
  Promise.all([facesDasCartas(cartas), carregarArte()]).then(async ([imagens, img]) => {
    if (desmontada) return;
    const circulo = desenharCirculo(img, op.valor);
    const halo = document.createElement('canvas');
    halo.width = LARGURA / 2;
    halo.height = ALTURA / 2;
    const hctx = halo.getContext('2d')!;
    hctx.filter = 'blur(5px)';
    for (let i = 0; i < 2; i++) hctx.drawImage(circulo, 0, 0, halo.width, halo.height);
    desenho = guardar(new THREE.MeshBasicMaterial({ map: textura(circulo), transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
    aceso = guardar(new THREE.MeshBasicMaterial({ map: textura(halo), transparent: true, opacity: 0, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending }));
    giravel.add(new THREE.Mesh(geoArte, desenho), new THREE.Mesh(geoArte, aceso));

    const costas = textura(versoGuardado());
    imagens.forEach((face, i) => {
      const carta = criarCarta3D(geoCarta, textura(face), costas, { known: cartas[i].tomada, espessura: ESPESSURA });
      carta.group.visible = false;
      carta.front.userData.i = i;
      scene.add(carta.group);
      lixo.push(carta);
      pecas.push({ ...carta, viva: 0, espera: 0 });
    });
    // tudo vai para a placa de vídeo antes de o círculo se mexer: senão a abertura trava no meio
    for (const t of lixo.filter((x) => x instanceof THREE.Texture)) {
      renderer.initTexture(t);
      await respiro();
      if (desmontada) return;
    }
    pecas.forEach((c) => (c.group.visible = true));
    await renderer.compileAsync(scene, camera);
    if (desmontada) return;
    op.tela.style.opacity = '0';
    renderer.render(scene, camera);
    renderer.clear();
    op.tela.style.opacity = '';
    pecas.forEach((c) => (c.group.visible = false));
    antes = performance.now();
    s.fase = 'abrindo';
    s.t = op.parado ? TEXTO : 0;
    darCartas(op.parado ? 0 : PRIMEIRA_CARTA);
    op.onCirculo(false);
  }, op.onFim);

  // ---------- laço ----------
  const p3 = new THREE.Vector3();
  /** Ponto da tela (em pixels do painel) de uma posição da cena. */
  const naTela = (v: THREE.Vector3) => {
    p3.copy(v).project(camera);
    return { x: ((p3.x + 1) / 2) * m.w, y: ((1 - p3.y) / 2) * m.h };
  };
  const lua = new THREE.Vector3();
  const destino = () => {
    const no = posicaoDoMarco(op.marco);
    const e = m.circulo.largura / LARGURA;
    return { x: m.circulo.x + (no.x - CX) * e, y: m.circulo.y + (no.y - CY) * e };
  };

  /** Cartas de pé e mouse parado: só um balanço lento, e 30 quadros por segundo bastam. */
  const emRepouso = () =>
    s.fase === 'abrindo' && s.t > TEXTO && Math.abs(s.foco - s.pos) < 0.002 && inclina.distanceTo(ponteiro) < 0.004 &&
    Math.abs(s.energia - ENERGIA_CALMA) < 0.01 && pecas.every((p, i) => p.viva === (cartas[i].grupo === grupoDoFoco() ? 1 : 0));

  let quadro = 0;
  let antes = performance.now();
  const passo = (agora: number) => {
    quadro = requestAnimationFrame(passo);
    if (emRepouso() && agora - antes < 1000 / 30 - 2) return;
    const dt = Math.min(0.05, Math.max(0, (agora - antes) / 1000));
    antes = agora;
    if (s.fase === 'preparando' || s.fase === 'fim' || !desenho || !aceso) return;
    s.t += dt;
    const { t } = s;
    const rel = agora / 1000;
    const ease = (taxa: number) => 1 - Math.exp(-taxa * dt);
    const premio = s.fase === 'premio';

    // ---------- quanto o círculo está deitado ----------
    let deita = 1;
    if (s.fase === 'abrindo') deita = suave(DEITA, DEITA_FIM, t);
    else if (premio) deita = 1 - suave(VOLTA, VOLTA + DURA_VOLTA, t);
    else deita = 1 - suave(0.2, 1.15, t);
    if (op.parado) deita = s.fase === 'abrindo' ? 1 : 0;

    s.pos += (s.foco - s.pos) * ease(7);
    inclina.lerp(ponteiro, ease(8));
    corAlvo.set(cartas[s.foco].card.color);
    cor.lerp(corAlvo, ease(6));

    // energia: pulsa ao abrir, enche ao aprender
    let alvoEnergia = ENERGIA_CALMA;
    if (s.fase === 'abrindo' && t < DEITA_FIM) alvoEnergia = 0.75 * Math.sin(limitar(t / DEITA_FIM) * Math.PI) + 0.1;
    if (premio) alvoEnergia = t < ESTOURO ? 0.2 + 1.2 * limitar((t - CARREGA * 0.6) / (ESTOURO - CARREGA * 0.6)) ** 1.5 : t < VOLTA ? 0.3 : 0.1;
    if (s.fase === 'fechando') alvoEnergia = 0;
    s.energia += (alvoEnergia - s.energia) * ease(9);
    if (premio && t > CARREGA * 0.5 && t < VOLTA) s.giro -= dt * s.energia * 2.6;
    // para voltar ao lugar o giro extra termina em uma volta completa
    const voltaCompleta = Math.round(s.giro / (2 * Math.PI)) * 2 * Math.PI;
    const giroExtra = premio && t > VOLTA ? entre(voltaCompleta, s.giro, deita) : s.giro;
    const giroFoco = -s.pos * PASSO;
    const giroFocoReto = Math.round(giroFoco / (2 * Math.PI)) * 2 * Math.PI;

    const { circulo } = m;
    const angulo = -DEITADO * deita;
    const tamanho = entre(circulo.largura, (m.raio * LARGURA) / RAIO_LUAS, deita);
    altar.position.set(
      mundoX(entre(circulo.x, m.w / 2, deita)),
      entre(mundoY(circulo.y), mundoY(m.chao) + m.raio * Math.cos(DEITADO), deita),
      -m.raio * Math.sin(DEITADO) * deita,
    );
    altar.rotation.x = angulo;
    giravel.rotation.z = entre(giroFocoReto, giroFoco, deita) + giroExtra;
    giravel.scale.setScalar(tamanho);
    desenho.opacity = entre(1, 0.62, deita) + s.energia * 0.3;
    aceso.color.copy(cor);
    aceso.opacity = Math.min(1, s.energia);
    altar.updateMatrixWorld(true);

    poca.position.set(0, -m.raio, 2);
    poca.scale.setScalar(m.carta * 1.9);
    (poca.material as THREE.MeshBasicMaterial).color.copy(cor);
    (poca.material as THREE.MeshBasicMaterial).opacity = (pecas[s.foco]?.viva ?? 0) * 0.5 * deita;

    // ---------- cartas ----------
    const grupo = grupoDoFoco();
    const recolher = s.fase !== 'abrindo';
    pecas.forEach((c, i) => {
      const escolhida = premio && i === s.escolhida;
      const dePe = escolhida || (!recolher && cartas[i].grupo === grupo);
      if (dePe && c.espera > 0) c.espera -= dt;
      else c.viva = limitar(c.viva + (dePe ? dt / 0.75 : -dt / 0.38));
      if (op.parado) c.viva = dePe ? 1 : 0;
      const g = c.group;
      g.visible = c.viva > 0.01;
      if (!g.visible) return;

      const d = THREE.MathUtils.clamp(i - s.pos, -3.5, 3.5);
      const perto = 1 - Math.min(1, Math.abs(d));
      const q = chega(c.viva);
      const fi = d * PASSO;
      lua.set(m.raio * Math.sin(fi), -m.raio * Math.cos(fi), 0);
      altar.localToWorld(lua);
      const escala = m.carta * entre(0.86, 1.04, perto) * entre(0.3, 1, q);
      const meia = (escala * PROPORCAO_CARTA) / 2;
      // nasce deitada na lua, de costas, e se levanta virando a frente
      g.position.set(lua.x, lua.y + (meia + m.carta * 0.1) * q + Math.sin(q * Math.PI) * m.carta * 0.18, lua.z + perto * m.carta * 0.25);
      g.rotation.set(-DEITADO * (1 - q), fi * 0.55 + (1 - q) * Math.PI, 0);
      g.scale.setScalar(escala);
      const opaca = limitar(c.viva * 5);

      let holo = entre(0.25, 1, perto);
      if (perto > 0.5 && !premio) {
        g.position.y += Math.sin(rel * 1.3) * m.carta * 0.012 * q;
        g.rotation.x -= inclina.y * 0.22 * perto * q;
        g.rotation.y += inclina.x * 0.34 * perto * q;
      }

      if (escolhida) {
        if (!s.dePonto.lengthSq()) {
          s.dePonto.copy(g.position);
          s.deEscala = escala;
        }
        const sobe = suave(0, CARREGA, t);
        const centroY = mundoY(m.h * 0.42);
        const grande = Math.min(m.carta * 1.3, m.w * 0.6, (m.h * 0.46) / PROPORCAO_CARTA);
        // carregando: sobe devagar e encolhe um pouco, juntando força; no estouro, salta
        const junta = limitar((t - CARREGA) / (ESTOURO - CARREGA));
        const salto = t > ESTOURO ? Math.exp(-(t - ESTOURO) * 5) * 0.2 : 0;
        const volta = suave(VOLTA, VOLTA + DURA_VOLTA, t);
        const fim = destino();
        const flutua = t > ESTOURO ? Math.sin((t - ESTOURO) * 1.6) * 4 : 0;
        g.position.set(
          entre(entre(s.dePonto.x, 0, sobe), mundoX(fim.x), volta),
          entre(entre(s.dePonto.y, centroY + junta * 10, sobe) + flutua, mundoY(fim.y), volta) + Math.sin(volta * Math.PI) * m.h * 0.07,
          entre(entre(s.dePonto.z, 60, sobe), 0, volta),
        );
        const rodada = t > ESTOURO ? 1 - (1 - limitar((t - ESTOURO) / 1.15)) ** 4 : 0;
        g.rotation.set(-0.1 * junta * (1 - rodada), rodada * Math.PI * 2 + volta * Math.PI * 2 + Math.sin(rel * 1.1) * 0.05 * sobe * (1 - volta), 0);
        g.scale.setScalar(entre(entre(s.deEscala, grande, sobe) * (1 - junta * 0.05 * (1 - rodada) + salto), m.circulo.largura * 0.02, volta));
        holo = 1 + junta + salto * 6;
        inclina.set(Math.sin(rel * 1.4) * 0.6, 0.2);
      }

      c.front.material.opacity = opaca;
      c.back.material.opacity = opaca;
      const u = c.foil.material.uniforms;
      u.uTime.value = rel;
      u.uStrength.value = holo * (cartas[i].tomada ? 0.15 : 1) * opaca;
      (u.uTilt.value as THREE.Vector2).set(g.rotation.y + d * 0.1, g.rotation.x);
    });

    // ---------- recompensa ----------
    const materialClarao = clarao.material as THREE.MeshBasicMaterial;
    materialClarao.opacity = 0;
    ondas.forEach((o) => ((o.material as THREE.MeshBasicMaterial).opacity = 0));
    if (premio) {
      const g = pecas[s.escolhida].group;
      const centro = naTela(g.position);
      const corCss = cartas[s.escolhida].card.color;
      const depois = t - ESTOURO;
      if (t > CARREGA * 0.7 && depois < -0.12) {
        // as runas do altar soltam faíscas que a carta puxa
        const quantas = dt * entre(40, 230, limitar((t - CARREGA) / (ESTOURO - CARREGA)));
        for (let n = Math.floor(quantas + Math.random()); n > 0; n--) {
          const a = Math.random() * Math.PI * 2;
          lua.set(Math.cos(a) * m.raio * 0.7, Math.sin(a) * m.raio * 0.7, 0);
          altar.localToWorld(lua);
          faiscas.puxar(naTela(lua), { x: centro.x + (Math.random() - 0.5) * m.carta, y: centro.y + (Math.random() - 0.2) * m.carta }, corCss);
        }
      }
      if (!s.estourou && depois >= 0) {
        s.estourou = true;
        s.energia = 1.6;
        faiscas.estourar(centro, g.scale.x, g.scale.x * PROPORCAO_CARTA, corCss, 190, 1.15);
        navigator.vibrate?.([35, 40, 60]);
        op.onEstouro();
      }
      clarao.position.copy(g.position).setZ(g.position.z - 30);
      materialClarao.color.set(corCss);
      clarao.scale.setScalar(m.carta * (depois > 0 ? 3.4 + Math.exp(-depois * 4) * 2.4 : 2.6));
      materialClarao.opacity = (depois > 0 ? 0.42 + Math.exp(-depois * 5) * 0.9 : 0.45 * limitar((t - CARREGA) / (ESTOURO - CARREGA))) * (1 - suave(VOLTA, VOLTA + DURA_VOLTA * 0.8, t));
      ondas.forEach((o) => {
        const p = (depois - o.userData.atraso) / 0.85;
        if (p <= 0 || p >= 1) return;
        o.position.copy(g.position).setZ(g.position.z - 20);
        o.scale.setScalar(entre(m.carta * 0.5, Math.max(m.w, m.h) * 0.75, chega(p)));
        (o.material as THREE.MeshBasicMaterial).color.set(corCss);
        (o.material as THREE.MeshBasicMaterial).opacity = (1 - p) * 0.8;
      });
      if (!s.voltando && t >= VOLTA) {
        s.voltando = true;
        op.onVoltar();
      }
    }

    // ---------- fim ----------
    if (s.fase === 'abrindo' && !s.avisouTexto && t >= TEXTO) {
      s.avisouTexto = true;
      op.onAberta();
    }
    const acabou = op.parado ? 0 : premio ? VOLTA + DURA_VOLTA : 1.15;
    if (s.fase !== 'abrindo' && t >= acabou) {
      if (!s.devolveu) {
        s.devolveu = true;
        if (premio) {
          pecas[s.escolhida].viva = 0;
          faiscas.estourar(destino(), 12, 12, cartas[s.escolhida].card.color, 46, 0.42);
        }
        op.onCirculo(true);
      }
      if (premio) pecas[s.escolhida].group.visible = false;
      // o círculo em SVG aparece por baixo antes de a cena sair
      op.tela.style.opacity = String(1 - limitar((t - acabou) / 0.4));
      if (t >= acabou + (op.parado ? 0.05 : premio ? 0.95 : 0.42)) {
        s.fase = 'fim';
        op.onFim();
        return;
      }
    }

    principal.position.set(inclina.x * 300, 300 + inclina.y * 200, 900);
    contraluz.position.set(-m.w * 0.6, m.h * 0.3, -300);
    elemento.color.copy(cor);
    elemento.intensity = 1.1 + s.energia * 1.8;
    elemento.position.set(m.w * 0.25, mundoY(m.chao) - 40, 260);
    renderer.render(scene, camera);
    faiscas.passo(dt);
  };
  quadro = requestAnimationFrame(passo);

  // ---------- ponteiro: igual ao da vitrine de habilidades (um gesto, uma carta) ----------
  let inicioX: number | null = null;
  let arrastou = false;
  const raio = new THREE.Raycaster();
  const apontar = (e: PointerEvent) => {
    const r = palco.getBoundingClientRect();
    return new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2);
  };
  const livre = () => s.fase === 'abrindo' && s.t > PRIMEIRA_CARTA;
  const aoMover = (e: PointerEvent) => {
    if (e.pointerType === 'mouse') ponteiro.copy(apontar(e));
    if (inicioX === null || !livre()) return;
    const dx = e.clientX - inicioX;
    if (Math.abs(dx) > 12) arrastou = true;
    if (Math.abs(dx) > Math.max(50, Math.min(130, m.w * 0.15))) {
      inicioX = null;
      op.onEscolherCarta(THREE.MathUtils.clamp(s.foco + (dx < 0 ? 1 : -1), 0, cartas.length - 1));
    }
  };
  const aoDescer = (e: PointerEvent) => {
    inicioX = e.clientX;
    arrastou = false;
  };
  const aoSubir = (e: PointerEvent) => {
    inicioX = null;
    if (arrastou || !livre()) return;
    raio.setFromCamera(apontar(e), camera);
    const alvo = raio.intersectObjects(pecas.filter((c) => c.viva > 0.5).map((c) => c.front))[0];
    if (alvo) op.onEscolherCarta(alvo.object.userData.i);
  };
  const aoSair = () => {
    inicioX = null;
    ponteiro.set(0, 0);
  };
  op.tela.addEventListener('pointermove', aoMover);
  op.tela.addEventListener('pointerdown', aoDescer);
  op.tela.addEventListener('pointerup', aoSubir);
  op.tela.addEventListener('pointerleave', aoSair);

  return {
    focar(i: number) {
      if (i === s.foco) return;
      const mudouGrupo = cartas[i].grupo !== grupoDoFoco();
      // de um elemento para outro o altar gira no máximo uma volta
      if (Math.abs(i - s.pos) > 10) s.pos += Math.sign(i - s.pos) * 10;
      s.foco = i;
      if (mudouGrupo && pecas.length) darCartas(0.32);
    },
    aprender(i: number) {
      s.escolhida = i;
      s.fase = 'premio';
      s.t = 0;
    },
    /** Toque durante a recompensa: vai direto para a volta. */
    pular() {
      if (s.fase === 'premio' && s.t < VOLTA) s.t = Math.max(s.t, s.t < ESTOURO ? ESTOURO : VOLTA);
    },
    fechar() {
      if (s.fase === 'preparando') return op.onFim();
      if (s.fase !== 'abrindo') return;
      s.fase = 'fechando';
      s.t = 0;
      op.onVoltar();
    },
    dispose() {
      desmontada = true;
      cancelAnimationFrame(quadro);
      observador.disconnect();
      op.tela.removeEventListener('pointermove', aoMover);
      op.tela.removeEventListener('pointerdown', aoDescer);
      op.tela.removeEventListener('pointerup', aoSubir);
      op.tela.removeEventListener('pointerleave', aoSair);
      lixo.forEach((x) => x.dispose());
      renderer.dispose();
      // libera o contexto WebGL na hora (o navegador limita quantos podem existir)
      if (!op.tela.isConnected) renderer.forceContextLoss();
    },
  };
}

/** Onde ficam as cartas, a borda do altar e o texto, em pixels do painel. */
export function medidasDoRitual(w: number, h: number) {
  const carta = Math.min(214, w * 0.5, (h * 0.35) / PROPORCAO_CARTA);
  const altura = carta * PROPORCAO_CARTA;
  const yCarta = 114 + altura / 2;
  const chao = yCarta + altura * 0.57;
  return { carta, altura, yCarta, chao, raio: carta * 1.72, texto: chao + carta * 0.24 };
}
