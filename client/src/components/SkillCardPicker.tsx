// Vitrine 3D para escolher uma carta de habilidade ("figurinha").
// three.js: cartas em carrossel que inclinam na direção do mouse, luz que segue o
// cursor, um brilho holográfico leve por cima e sombra no chão. A carta escolhida voa para
// a área de habilidades. Animações por tempo real (delta), não por quadro.

import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { ChevronLeft, ChevronRight, Plus, X, Zap } from 'lucide-react';
import { PROFILES, findProfileAbility, type AbilityRank, type ProfileAbility, type ProfileId } from '@/data/profiles';
import TextoHabilidade, { NiveisHabilidade } from '@/components/TextoHabilidade';
import { pickerCards } from '@/utils/skillCards';
import { CARD_H, CARD_W, ensureCardFonts, ensureCardImages, renderCardBack, renderCardFace } from '@/components/skillCardCanvas';

interface SkillCardPickerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  profileId: ProfileId | null;
  knownAbilityIds: string[];
  onPickAbility: (ability: ProfileAbility) => void;
  onPickBlank: () => void;
}

const CARD_WORLD_H = 3.5;
const CARD_WORLD_W = (CARD_WORLD_H * CARD_W) / CARD_H;
const FOV = 35;

// Brilho holográfico: faixas de arco-íris que andam com a inclinação da carta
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
    vec3 color = rainbow * (0.025 + sweep * 0.11) + vec3(sparkle) * 0.35;
    gl_FragColor = vec4(color * uStrength, 1.0);
  }
`;

interface CardObject {
  group: THREE.Group;
  front: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshPhysicalMaterial>;
  back: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshPhysicalMaterial>;
  foil: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  pos: number; // posição suavizada no carrossel
}

export default function SkillCardPicker({ open, onOpenChange, profileId, knownAbilityIds, onPickAbility, onPickBlank }: SkillCardPickerProps) {
  const entries = useMemo(() => pickerCards(profileId, knownAbilityIds), [profileId, knownAbilityIds]);
  const [index, setIndex] = useState(0);
  // nível que se está lendo; vale só para a carta em que foi tocado (as outras abrem no Base)
  const [lendo, setLendo] = useState<{ id: string; rank: AbilityRank } | null>(null);
  const [ready, setReady] = useState(false);
  const [choosing, setChoosing] = useState(false);
  // sem WebGL (ou contexto recusado): mostra as cartas em 2D
  const [fallback, setFallback] = useState<string[] | null>(null);
  const mountRef = useRef<HTMLDivElement>(null);
  // estado lido pelo laço de animação sem recriar a cena
  const live = useRef({ index: 0, choosing: false, chooseT: 0, chooseStart: 0, pointer: new THREE.Vector2(), onChosen: () => {} });

  const current = entries[Math.min(index, entries.length - 1)];
  const ability = current?.card.abilityId ? findProfileAbility(current.card.abilityId) : undefined;
  const rankLido = lendo && lendo.id === ability?.id ? lendo.rank : 'base';

  useEffect(() => {
    if (open) {
      setIndex(0);
      setChoosing(false);
      setFallback(null);
    }
  }, [open]);

  useEffect(() => {
    live.current.index = index;
  }, [index]);

  const go = (delta: number) => {
    if (live.current.choosing) return;
    setIndex((i) => Math.max(0, Math.min(entries.length - 1, i + delta)));
  };

  const choose = () => {
    if (!current || current.known || live.current.choosing) return;
    live.current.choosing = true;
    live.current.chooseT = 0;
    live.current.chooseStart = performance.now();
    setChoosing(true);
    let done = false;
    live.current.onChosen = () => {
      if (done) return;
      done = true;
      live.current.choosing = false;
      if (current.card.key === 'blank') onPickBlank();
      else if (ability) onPickAbility(ability);
      onOpenChange(false);
    };
    // garante a conclusão mesmo se o navegador pausar os quadros (aba em segundo plano)
    window.setTimeout(() => live.current.onChosen(), 1100);
  };

  // Teclado: ← → navegam, Enter escolhe, Esc fecha
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') go(-1);
      else if (e.key === 'ArrowRight') go(1);
      else if (e.key === 'Enter') choose();
      else if (e.key === 'Escape') onOpenChange(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // ---------- Cena three.js ----------
  useEffect(() => {
    if (!open || !mountRef.current) return;
    const mount = mountRef.current;
    let disposed = false;
    let frame = 0;
    setReady(false);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      Promise.all([ensureCardFonts(), ensureCardImages(entries.map((e) => e.card))]).then(() => {
        if (!disposed) setFallback(entries.map(({ card, known }) => renderCardFace(card, { known }).toDataURL('image/png')));
      });
      return () => {
        disposed = true;
      };
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.98;
    mount.appendChild(renderer.domElement);
    renderer.domElement.style.touchAction = 'none';

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 100);

    // Luzes: ambiente baixa, luz principal que segue o mouse, contraluz vermelha, cor do perfil
    scene.add(new THREE.AmbientLight(0xffffff, 0.55));
    const key = new THREE.SpotLight(0xfff1e0, 40, 30, Math.PI / 5, 0.7, 1.4);
    key.position.set(0, 3, 7);
    scene.add(key, key.target);
    const rim = new THREE.PointLight(0xe0245e, 20, 20);
    rim.position.set(-4, 2.5, -2.5);
    scene.add(rim);
    const accent = new THREE.PointLight(new THREE.Color(profileId ? PROFILES[profileId].color : '#ff1744'), 10, 18);
    accent.position.set(4, -1.5, 3);
    scene.add(accent);

    // Sombra macia no chão
    const shadowCanvas = document.createElement('canvas');
    shadowCanvas.width = shadowCanvas.height = 128;
    const sctx = shadowCanvas.getContext('2d')!;
    const sg = sctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    sg.addColorStop(0, 'rgba(0,0,0,0.75)');
    sg.addColorStop(1, 'rgba(0,0,0,0)');
    sctx.fillStyle = sg;
    sctx.fillRect(0, 0, 128, 128);
    const shadowTex = new THREE.CanvasTexture(shadowCanvas);
    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(3.2, 1.1),
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }),
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.set(0, -CARD_WORLD_H / 2 - 0.35, 0);
    scene.add(shadow);

    const geometry = new THREE.PlaneGeometry(CARD_WORLD_W, CARD_WORLD_H);
    const textures: THREE.Texture[] = [shadowTex];
    const cards: CardObject[] = [];
    const clock = new THREE.Clock();
    const raycaster = new THREE.Raycaster();
    const tilt = new THREE.Vector2();

    const resize = () => {
      const w = mount.clientWidth;
      const h = mount.clientHeight;
      renderer.setSize(w, h, false);
      renderer.domElement.style.width = `${w}px`;
      renderer.domElement.style.height = `${h}px`;
      camera.aspect = w / Math.max(h, 1);
      // distância para a carta do meio caber (altura e largura) com folga
      const halfFov = THREE.MathUtils.degToRad(FOV / 2);
      const fitH = (CARD_WORLD_H * 1.45) / 2 / Math.tan(halfFov);
      const fitW = (CARD_WORLD_W * 1.6) / 2 / (Math.tan(halfFov) * camera.aspect);
      camera.position.set(0, 0.15, Math.max(fitH, fitW));
      camera.lookAt(0, 0, 0);
      camera.updateProjectionMatrix();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(mount);
    resize();

    const build = async () => {
      await Promise.all([ensureCardFonts(), ensureCardImages(entries.map((e) => e.card))]);
      if (disposed) return;
      const backTex = new THREE.CanvasTexture(renderCardBack());
      backTex.colorSpace = THREE.SRGBColorSpace;
      backTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
      textures.push(backTex);
      entries.forEach(({ card, known }, i) => {
        const tex = new THREE.CanvasTexture(renderCardFace(card, { known }));
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
        textures.push(tex);
        const front = new THREE.Mesh(
          geometry,
          new THREE.MeshPhysicalMaterial({
            map: tex,
            transparent: true,
            alphaTest: 0.5,
            roughness: 0.55,
            metalness: 0.03,
            clearcoat: 0.45,
            clearcoatRoughness: 0.35,
            color: known ? new THREE.Color(0.55, 0.55, 0.55) : new THREE.Color(1, 1, 1),
          }),
        );
        const back = new THREE.Mesh(
          geometry,
          new THREE.MeshPhysicalMaterial({ map: backTex, transparent: true, alphaTest: 0.5, roughness: 0.5, clearcoat: 0.6 }),
        );
        back.rotation.y = Math.PI;
        back.position.z = -0.004;
        const foil = new THREE.Mesh(
          geometry,
          new THREE.ShaderMaterial({
            vertexShader: FOIL_VERTEX,
            fragmentShader: FOIL_FRAGMENT,
            uniforms: {
              uMask: { value: tex },
              uTilt: { value: new THREE.Vector2() },
              uTime: { value: 0 },
              uStrength: { value: known ? 0.15 : 1 },
            },
            transparent: true,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          }),
        );
        foil.position.z = 0.003;
        const group = new THREE.Group();
        group.add(front, back, foil);
        group.userData.index = i;
        scene.add(group);
        cards.push({ group, front, back, foil, pos: i - live.current.index });
      });
      setReady(true);
    };
    build();

    const loop = () => {
      frame = requestAnimationFrame(loop);
      const dt = Math.min(clock.getDelta(), 0.05);
      const t = clock.elapsedTime;
      const state = live.current;
      // suavização independente de framerate
      const ease = (rate: number) => 1 - Math.exp(-rate * dt);
      tilt.lerp(state.pointer, ease(8));

      // progresso pelo relógio: dura 0,85 s mesmo com poucos quadros por segundo
      if (state.choosing) state.chooseT = Math.min(1, (performance.now() - state.chooseStart) / 850);

      cards.forEach((c, i) => {
        const target = i - state.index;
        c.pos += (target - c.pos) * ease(9);
        const d = c.pos;
        const ad = Math.abs(d);
        const spread = ad <= 1 ? d * 2.35 : Math.sign(d) * (2.35 + (ad - 1) * 1.5);
        const isCenter = i === state.index;
        const g = c.group;
        g.visible = ad < 3.6;
        g.position.set(spread, Math.sin(t * 1.3 + i) * 0.05, -ad * 1.3);
        g.rotation.set(0, -THREE.MathUtils.clamp(d, -2, 2) * 0.5, 0);
        const s = THREE.MathUtils.lerp(1, 0.82, Math.min(ad, 1));
        g.scale.setScalar(s);
        if (isCenter && ad < 0.5) {
          // a carta do meio inclina na direção do mouse
          g.rotation.x = -tilt.y * 0.28;
          g.rotation.y += tilt.x * 0.4;
          g.rotation.z = Math.sin(t * 0.9) * 0.015;
          if (state.choosing) {
            const p = state.chooseT;
            const e = p * p * (3 - 2 * p);
            g.rotation.y += e * Math.PI * 2;
            g.position.y += Math.sin(e * Math.PI) * 0.6 - e * e * 6;
            g.position.z += e * 1.5;
            g.scale.setScalar(s * (1 + Math.sin(e * Math.PI) * 0.15 - e * 0.5));
          }
        } else if (state.choosing) {
          g.position.y -= state.chooseT * state.chooseT * 4;
        }
        const foilMat = c.foil.material;
        foilMat.uniforms.uTime.value = t;
        // brilho forte só na carta do meio; nas laterais, discreto
        const known = entries[i]?.known;
        foilMat.uniforms.uStrength.value = (known ? 0.15 : 1) * THREE.MathUtils.lerp(1, 0.25, Math.min(ad, 1));
        (foilMat.uniforms.uTilt.value as THREE.Vector2).set(isCenter ? tilt.x * 0.4 : 0, isCenter ? -tilt.y * 0.28 : 0);
      });

      shadow.position.x = 0;
      (shadow.material as THREE.MeshBasicMaterial).opacity = state.choosing ? 1 - state.chooseT : 1;
      key.position.set(tilt.x * 4, 2.5 + tilt.y * 2, 7);
      key.target.position.set(0, 0, 0);
      rim.intensity = 16 + Math.sin(t * 2.1) * 4;

      renderer.render(scene, camera);

      if (state.choosing && state.chooseT >= 1) state.onChosen();
    };
    loop();

    // Ponteiro: inclina, arrasta para trocar de carta, clica para escolher.
    // Cada arrasto passa no máximo uma carta, e só depois de andar boa parte da largura.
    let dragStart: number | null = null;
    let dragged = false;
    const dragThreshold = () => Math.max(90, Math.min(160, renderer.domElement.clientWidth * 0.18));
    const setPointer = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      live.current.pointer.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -(((e.clientY - rect.top) / rect.height) * 2 - 1));
    };
    const onMove = (e: PointerEvent) => {
      setPointer(e);
      if (dragStart === null) return;
      if (Math.abs(e.clientX - dragStart) > 12) dragged = true; // já não é um clique
      if (Math.abs(e.clientX - dragStart) > dragThreshold()) {
        go(e.clientX < dragStart ? 1 : -1);
        dragStart = null; // solta só no pointerup: um gesto, uma carta
      }
    };
    const onDown = (e: PointerEvent) => {
      setPointer(e);
      dragStart = e.clientX;
      dragged = false;
    };
    const onUp = (e: PointerEvent) => {
      const wasDrag = dragged;
      dragStart = null;
      if (wasDrag) return;
      const rect = renderer.domElement.getBoundingClientRect();
      const ndc = new THREE.Vector2(((e.clientX - rect.left) / rect.width) * 2 - 1, -(((e.clientY - rect.top) / rect.height) * 2 - 1));
      raycaster.setFromCamera(ndc, camera);
      const hit = raycaster.intersectObjects(cards.map((c) => c.front))[0];
      if (!hit) return;
      const hitIndex = hit.object.parent?.userData.index as number;
      if (hitIndex === live.current.index) chooseRef.current();
      else setIndex(hitIndex);
    };
    const onLeave = () => live.current.pointer.set(0, 0);
    // Roda/trackpad: soma o deslocamento e troca uma carta a cada ~1 clique de roda. Depois de
    // trocar, espera o gesto parar (sem eventos por 250 ms) para a inércia do trackpad não
    // passar várias cartas seguidas.
    let wheelAcc = 0;
    let wheelLast = 0;
    let wheelLocked = false;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const now = performance.now();
      const gap = now - wheelLast;
      wheelLast = now;
      if (gap > 250) wheelLocked = false; // gesto anterior terminou
      if (gap > 800) wheelAcc = 0; // deslocamento antigo não conta
      if (wheelLocked) return;
      const unit = e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1; // linhas/páginas → px
      const delta = (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) * unit;
      wheelAcc += delta;
      if (Math.abs(wheelAcc) < 90) return;
      go(wheelAcc > 0 ? 1 : -1);
      wheelAcc = 0;
      wheelLocked = true;
    };
    const el = renderer.domElement;
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerdown', onDown);
    el.addEventListener('pointerup', onUp);
    el.addEventListener('pointerleave', onLeave);
    el.addEventListener('wheel', onWheel, { passive: false });

    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerdown', onDown);
      el.removeEventListener('pointerup', onUp);
      el.removeEventListener('pointerleave', onLeave);
      el.removeEventListener('wheel', onWheel);
      cards.forEach((c) => {
        c.front.material.dispose();
        c.back.material.dispose();
        c.foil.material.dispose();
      });
      geometry.dispose();
      shadow.geometry.dispose();
      (shadow.material as THREE.Material).dispose();
      textures.forEach((tx) => tx.dispose());
      renderer.dispose();
      // libera o contexto WebGL na hora (o navegador limita quantos podem existir)
      renderer.forceContextLoss();
      el.remove();
    };
    // a cena é recriada só quando abre ou quando a lista de cartas muda
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, entries]);

  // `choose` muda a cada render; o laço usa sempre a versão atual
  const chooseRef = useRef(choose);
  chooseRef.current = choose;

  if (!open) return null;

  const definition = profileId ? PROFILES[profileId] : null;

  return (
    <div className="fixed inset-0 z-[80] flex flex-col bg-black/90 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Escolher habilidade">
      {/* Cabeçalho */}
      <div className="flex items-center gap-3 px-4 pt-4 md:px-8 md:pt-6">
        <div className="min-w-0">
          <h2 className="font-display text-2xl md:text-3xl text-primary uppercase leading-none">Escolha uma carta</h2>
          <p className="font-mono text-[11px] text-white/50 mt-1">
            {definition
              ? `Habilidades de ${definition.name} · aprenda com Treinamento (nível 3 e níveis ímpares seguintes)`
              : 'Escolha um perfil no topo da ficha para ver as habilidades dele. A carta em branco cria uma habilidade livre.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onOpenChange(false)}
          className="ml-auto w-9 h-9 flex items-center justify-center border border-primary text-primary hover:bg-primary hover:text-black transition-colors"
          aria-label="Fechar"
        >
          <X size={18} />
        </button>
      </div>

      {/* Cena 3D */}
      <div className="relative flex-1 min-h-0">
        <div ref={mountRef} className="absolute inset-0 cursor-grab active:cursor-grabbing" />
        {fallback && (
          <div className="absolute inset-0 flex items-center justify-center gap-3 px-14 overflow-hidden">
            {fallback.map((src, i) =>
              Math.abs(i - index) <= 1 ? (
                <button
                  key={i}
                  type="button"
                  onClick={() => (i === index ? choose() : setIndex(i))}
                  className={`h-[85%] max-h-[420px] aspect-[512/716] transition-transform ${i === index ? 'scale-100' : 'scale-75 opacity-50'}`}
                  aria-label={entries[i]?.card.name}
                >
                  <img src={src} alt="" className="w-full h-full object-contain" draggable={false} />
                </button>
              ) : null,
            )}
          </div>
        )}
        {!ready && !fallback && (
          <div className="absolute inset-0 flex items-center justify-center font-mono text-xs text-white/50">Embaralhando as cartas…</div>
        )}
        <button
          type="button"
          onClick={() => go(-1)}
          disabled={index === 0 || choosing}
          className="absolute left-2 md:left-8 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center border border-primary text-primary bg-black/60 hover:bg-primary hover:text-black disabled:opacity-20 transition-colors"
          aria-label="Carta anterior"
        >
          <ChevronLeft size={20} />
        </button>
        <button
          type="button"
          onClick={() => go(1)}
          disabled={index >= entries.length - 1 || choosing}
          className="absolute right-2 md:right-8 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center border border-primary text-primary bg-black/60 hover:bg-primary hover:text-black disabled:opacity-20 transition-colors"
          aria-label="Próxima carta"
        >
          <ChevronRight size={20} />
        </button>
      </div>

      {/* Texto da carta atual + escolher */}
      {current && (
        <div className="px-4 pb-4 md:px-8 md:pb-6">
          {/* altura fixa: o texto rola por dentro e a cena (e as setas) não mudam de lugar */}
          <div className="max-w-2xl mx-auto border border-primary/40 bg-black/70 p-4 h-56 md:h-52 flex flex-col gap-2">
            <div className="flex items-center gap-2 shrink-0">
              <span className="font-display text-2xl md:text-3xl uppercase leading-none truncate min-w-0" style={{ color: current.card.color }}>
                {current.card.name}
              </span>
              <span className="font-mono text-xs text-white/40 shrink-0">
                {index + 1}/{entries.length}
              </span>
              <button
                type="button"
                onClick={choose}
                disabled={current.known || choosing}
                className="ml-auto shrink-0 h-9 px-4 flex items-center gap-1.5 font-display text-lg uppercase bg-primary text-black hover:brightness-110 disabled:bg-zinc-800 disabled:text-zinc-500 transition"
              >
                {current.known ? 'Já na ficha' : <><Plus size={16} /> Escolher</>}
              </button>
            </div>
            {ability ? (
              <div className="flex-1 min-h-0 overflow-y-auto space-y-1.5 pr-1">
                <div className="max-w-xs">
                  <NiveisHabilidade
                    ability={ability}
                    rank={rankLido}
                    cor={current.card.color}
                    onEscolher={(rank) => setLendo({ id: ability.id, rank })}
                  />
                </div>
                <p className="font-mono text-sm text-white/85 leading-relaxed">
                  <TextoHabilidade ability={ability} rank={rankLido} cor={current.card.color} />
                </p>
                {ability.automation && (
                  <p className="font-mono text-xs leading-relaxed text-white/55 flex gap-1.5">
                    <Zap size={13} className="shrink-0 mt-px" style={{ color: current.card.color }} /> {ability.automation}
                  </p>
                )}
              </div>
            ) : (
              <p className="font-mono text-sm text-white/70 leading-relaxed">
                Cria uma habilidade livre: você escreve o nome, a origem, o custo e o efeito na própria carta.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
