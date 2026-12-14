import {
  Color,
  Mesh,
  MeshBasicMaterial,
  ShaderMaterial,
  UniformsUtils,
  Vector2,
  WebGLRenderTarget,
  type Camera,
  type ColorRepresentation,
  type Material,
  type Object3D,
  type Scene,
  type WebGLRenderer,
} from 'three'
import { FullScreenQuad, Pass } from 'three/addons/postprocessing/Pass.js'

/**
 * Hand-drawn "boiling" outline for three.js, as a post-processing pass.
 *
 * The selected objects are drawn white-on-black into a small mask. The pass then traces the mask's
 * edge through a noise-displaced lookup, so the line wanders like a pen stroke, and re-seeds that
 * noise a few times per second, so the line is redrawn ("boils") like frame-by-frame animation.
 * A faint diagonal hatching fills the silhouette.
 *
 * Usage, same shape as three's OutlinePass:
 *   const outline = new ScribbleOutlinePass(scene, camera, { color: 'white' })
 *   composer.addPass(outline)            // after OutputPass, so `color` is a display colour
 *   outline.selectedObjects = [mesh]     // or a Group: every visible mesh inside is outlined
 *   outline.strength = 1                 // 0..1; ease it for fade in/out
 */
export interface ScribbleOutlineOptions {
  /** Line and hatching colour, in display (sRGB) space when the pass runs after OutputPass. */
  color?: ColorRepresentation
  /** Times per second the line is redrawn. 0 freezes it (use for prefers-reduced-motion). */
  boilRate?: number
  /** Line thickness, in pixels. */
  thickness?: number
  /** How far the line wanders from the true edge, in pixels. */
  wobble?: number
  /** Opacity of the second, looser stroke that makes the line look sketched (0 to disable). */
  secondStroke?: number
  /** Opacity of the diagonal hatching inside the silhouette (0 to disable). */
  hatch?: number
  /** Spacing of the hatching lines, in pixels. */
  hatchSpacing?: number
  /** Speed the hatching drifts, in spacings per second (0 to keep it still). */
  hatchDrift?: number
  /** Mask resolution relative to the screen. 0.5 is plenty and keeps the pass cheap. */
  maskScale?: number
  /** Layer used internally to render the mask. Pick one your scene does not use. */
  layer?: number
}

const ScribbleShader = {
  uniforms: {
    tDiffuse: { value: null },
    tMask: { value: null },
    uResolution: { value: new Vector2(1, 1) },
    uColor: { value: new Color('white') },
    uStrength: { value: 0 },
    uSeed: { value: 0 },
    uTime: { value: 0 },
    uThickness: { value: 2.2 },
    uWobble: { value: 6 },
    uSecondStroke: { value: 0.55 },
    uHatch: { value: 0.16 },
    uHatchSpacing: { value: 9 },
    uHatchDrift: { value: 0.25 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform sampler2D tMask;
    uniform vec2 uResolution;
    uniform vec3 uColor;
    uniform float uStrength;
    uniform float uSeed;
    uniform float uTime;
    uniform float uThickness;
    uniform float uWobble;
    uniform float uSecondStroke;
    uniform float uHatch;
    uniform float uHatchSpacing;
    uniform float uHatchDrift;
    varying vec2 vUv;

    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      vec2 u = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
    }

    // Edge of the mask, read through a displaced lookup so it wanders like a pen line.
    float stroke(vec2 uv, float seed, float radius, float wobble) {
      vec2 px = 1.0 / uResolution;
      vec2 offset = vec2(noise(uv * 9.0 + seed), noise(uv * 9.0 + seed + 17.0)) - 0.5;
      vec2 p = uv + offset * wobble * px;
      float center = texture2D(tMask, p).r;
      float outside = 0.0;
      for (int i = 0; i < 8; i++) {
        float a = float(i) * 0.785398;
        outside = max(outside, texture2D(tMask, p + vec2(cos(a), sin(a)) * radius * px).r);
      }
      return clamp(outside - center, 0.0, 1.0);
    }

    void main() {
      vec4 base = texture2D(tDiffuse, vUv);
      if (uStrength <= 0.001) { gl_FragColor = base; return; }
      float line = stroke(vUv, uSeed, uThickness, uWobble);
      if (uSecondStroke > 0.0) {
        line = max(line, stroke(vUv, uSeed + 5.3, uThickness * 1.55, uWobble * 1.6) * uSecondStroke);
      }
      vec2 frag = vUv * uResolution;
      float inside = texture2D(tMask, vUv).r;
      float hatch = step(0.86, fract((frag.x + frag.y) / uHatchSpacing + uTime * uHatchDrift)) * inside * uHatch;
      vec3 color = mix(base.rgb, uColor, clamp(line * uStrength, 0.0, 1.0));
      color = mix(color, uColor, hatch * uStrength);
      gl_FragColor = vec4(color, base.a);
    }
  `,
}

export class ScribbleOutlinePass extends Pass {
  /** Objects (meshes or groups) to outline. Empty means no outline. */
  selectedObjects: Object3D[] = []
  /** 0..1. Ease it toward 1 on hover and back to 0 to fade the outline. */
  strength = 1
  boilRate: number

  private readonly scene: Scene
  private readonly camera: Camera
  private readonly layer: number
  private readonly maskScale: number
  private readonly mask = new WebGLRenderTarget(1, 1)
  private readonly maskMaterial = new MeshBasicMaterial({ color: 'white' })
  private readonly material: ShaderMaterial
  private readonly quad: FullScreenQuad
  private time = 0

  constructor(scene: Scene, camera: Camera, options: ScribbleOutlineOptions = {}) {
    super()
    this.scene = scene
    this.camera = camera
    this.layer = options.layer ?? 31
    this.maskScale = options.maskScale ?? 0.5
    this.boilRate = options.boilRate ?? 8
    this.material = new ShaderMaterial({
      uniforms: UniformsUtils.clone(ScribbleShader.uniforms),
      vertexShader: ScribbleShader.vertexShader,
      fragmentShader: ScribbleShader.fragmentShader,
    })
    const u = this.material.uniforms
    u.tMask.value = this.mask.texture
    if (options.color !== undefined) u.uColor.value.set(options.color)
    if (options.thickness !== undefined) u.uThickness.value = options.thickness
    if (options.wobble !== undefined) u.uWobble.value = options.wobble
    if (options.secondStroke !== undefined) u.uSecondStroke.value = options.secondStroke
    if (options.hatch !== undefined) u.uHatch.value = options.hatch
    if (options.hatchSpacing !== undefined) u.uHatchSpacing.value = options.hatchSpacing
    if (options.hatchDrift !== undefined) u.uHatchDrift.value = options.hatchDrift
    this.quad = new FullScreenQuad(this.material)
  }

  /** Line colour, in display (sRGB) space when the pass runs after OutputPass. */
  setColor(color: ColorRepresentation) {
    this.material.uniforms.uColor.value.set(color)
  }

  setSize(width: number, height: number) {
    this.material.uniforms.uResolution.value.set(width, height)
    this.mask.setSize(Math.max(1, Math.round(width * this.maskScale)), Math.max(1, Math.round(height * this.maskScale)))
  }

  render(renderer: WebGLRenderer, writeBuffer: WebGLRenderTarget, readBuffer: WebGLRenderTarget, deltaTime: number) {
    this.time += deltaTime
    const u = this.material.uniforms
    const active = this.strength > 0.001 && this.selectedObjects.length > 0
    u.tDiffuse.value = readBuffer.texture
    u.uStrength.value = active ? this.strength : 0
    // Stepped seed: the line jumps to a new shape `boilRate` times a second, like hand-drawn frames.
    u.uSeed.value = this.boilRate > 0 ? Math.floor(this.time * this.boilRate) * 7.31 : 0
    u.uTime.value = this.boilRate > 0 ? this.time : 0
    if (active) this.renderMask(renderer)
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer)
    if (this.clear) renderer.clear()
    this.quad.render(renderer)
  }

  /** Materiais do passe, para compilar os shaders antes do primeiro quadro (compileAsync) */
  warmUpMaterials() {
    return [this.material, this.maskMaterial]
  }

  dispose() {
    this.mask.dispose()
    this.maskMaterial.dispose()
    this.material.dispose()
    this.quad.dispose()
  }

  /** Draws the selection's silhouette white on black. Occluders are ignored on purpose. */
  private renderMask(renderer: WebGLRenderer) {
    const meshes: Mesh[] = []
    for (const root of this.selectedObjects) {
      root.traverseVisible((object) => {
        if (object instanceof Mesh && countsForMask(object.material)) meshes.push(object)
      })
    }
    const { scene, camera } = this
    const background = scene.background
    const layers = camera.layers.mask
    const clearColor = renderer.getClearColor(new Color())
    const clearAlpha = renderer.getClearAlpha()
    for (const mesh of meshes) mesh.layers.enable(this.layer)
    scene.background = null
    scene.overrideMaterial = this.maskMaterial
    camera.layers.set(this.layer)
    renderer.setRenderTarget(this.mask)
    renderer.setClearColor('black', 1)
    renderer.clear()
    renderer.render(scene, camera)
    for (const mesh of meshes) mesh.layers.disable(this.layer)
    camera.layers.mask = layers
    scene.overrideMaterial = null
    scene.background = background
    renderer.setClearColor(clearColor, clearAlpha)
  }
}

/**
 * Invisible hit areas would outline as a box, and fat lines (Line2 / drei <Line>) are drawn as
 * screen-space quads that turn into huge rectangles under a plain material, so both stay out.
 */
function countsForMask(material: Material | Material[]): boolean {
  const first = Array.isArray(material) ? material[0] : material
  if (!first) return false
  if (first.transparent && first.opacity === 0) return false
  return first.type !== 'LineMaterial'
}
