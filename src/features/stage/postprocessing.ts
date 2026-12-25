import * as THREE from 'three';

const VERTEX = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

/** What is bright enough to glow, taken from the average of a 4×4 block. */
const BRIGHT = /* glsl */ `
varying vec2 vUv;
uniform sampler2D tSource;
uniform vec2 uTexel;
void main() {
  vec3 c = vec3(0.0);
  c += texture2D(tSource, vUv + uTexel * vec2(-1.0, -1.0)).rgb;
  c += texture2D(tSource, vUv + uTexel * vec2(1.0, -1.0)).rgb;
  c += texture2D(tSource, vUv + uTexel * vec2(-1.0, 1.0)).rgb;
  c += texture2D(tSource, vUv + uTexel * vec2(1.0, 1.0)).rgb;
  c = min(c * 0.25, vec3(6.0));
  float l = max(c.r, max(c.g, c.b));
  gl_FragColor = vec4(c * smoothstep(0.95, 1.7, l), 1.0);
}`;

const BLUR = /* glsl */ `
varying vec2 vUv;
uniform sampler2D tSource;
uniform vec2 uStep;
void main() {
  vec3 c = texture2D(tSource, vUv).rgb * 0.227;
  c += (texture2D(tSource, vUv + uStep * 1.385).rgb + texture2D(tSource, vUv - uStep * 1.385).rgb) * 0.316;
  c += (texture2D(tSource, vUv + uStep * 3.231).rgb + texture2D(tSource, vUv - uStep * 3.231).rgb) * 0.070;
  gl_FragColor = vec4(c, 1.0);
}`;

/** The bright parts smeared away from the sun: shafts of light between the buildings. */
const SHAFTS = /* glsl */ `
varying vec2 vUv;
uniform sampler2D tSource;
uniform vec3 uSun;
uniform float uAspect;
void main() {
  vec2 stride = (uSun.xy - vUv) * 0.85 / 14.0;
  float jitter = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
  float light = 0.0;
  for (int i = 0; i < 14; i++) {
    vec2 p = clamp(vUv + stride * (float(i) + jitter), 0.0, 1.0);
    light += min(1.0, dot(texture2D(tSource, p).rgb, vec3(0.4))) * (1.0 - float(i) / 15.0);
  }
  vec2 away = (vUv - uSun.xy) * vec2(uAspect, 1.0);
  gl_FragColor = vec4(vec3(light * 0.075 * uSun.z * exp(-dot(away, away) * 1.1)), 1.0);
}`;

const FINISH = /* glsl */ `
varying vec2 vUv;
uniform sampler2D tSource, tGlow, tHalo, tShafts;
uniform vec3 uShaftColor;
uniform float uNight, uHurt, uGlow, uManga, uNegative, uSepia;
uniform vec2 uTexel;
float tone(vec2 offset) { return dot(texture2D(tSource, vUv + offset * uTexel).rgb, vec3(0.3, 0.55, 0.15)); }
vec3 filmic(vec3 x) { return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
void main() {
  vec3 color = texture2D(tSource, vUv).rgb;
  color += uGlow * (texture2D(tGlow, vUv).rgb * 0.28 + texture2D(tHalo, vUv).rgb * 0.5);
  color += uGlow * uShaftColor * texture2D(tShafts, vUv).r;
  color = filmic(color * 0.8);
  color = mix(color, color * vec3(0.94, 0.97, 1.12) + vec3(0.006, 0.008, 0.03), uNight);
  if (uManga > 0.0) {
    // printed page: flat steps of strong colour, hatching in the shade and ink where the tone jumps
    float light = dot(color, vec3(0.3, 0.55, 0.15));
    float flatLight = (floor(light * 5.0) + 0.6) / 5.0;
    vec3 page = mix(vec3(light), color, 1.45) * flatLight / max(light, 0.05);
    float hatch = step(0.62, fract((gl_FragCoord.x + gl_FragCoord.y) * uTexel.y * 105.0));
    page *= 1.0 - hatch * 0.45 * (1.0 - smoothstep(0.16, 0.3, light));
    float l = tone(vec2(-1.5, 0.0)), r = tone(vec2(1.5, 0.0)), d = tone(vec2(0.0, -1.5)), u = tone(vec2(0.0, 1.5));
    float ink = smoothstep(0.55, 1.0, length(vec2(r - l, u - d)) / (0.25 * (l + r + d + u) + 0.12));
    color = mix(color, clamp(page, 0.0, 1.0) * (1.0 - ink * 0.85), uManga);
  }
  if (uNegative > 0.0) {
    // stopped time spreads from the middle of the picture and turns its light inside out
    float reach = length((vUv - 0.5) * vec2(uTexel.y / uTexel.x, 1.0));
    float ring = smoothstep(0.05, 0.0, abs(reach - uNegative * 1.25));
    vec3 inside = pow(1.0 - sqrt(clamp(color, 0.0, 1.0)), vec3(2.0)) * vec3(0.92, 0.82, 1.15);
    color = mix(color, inside, step(reach, uNegative * 1.25)) + ring * vec3(0.5, 0.35, 0.8) * (1.0 - uNegative);
  }
  if (uSepia > 0.0) {
    float faded = sqrt(dot(color, vec3(0.3, 0.55, 0.15)));
    color = mix(color, pow(faded * vec3(1.08, 0.88, 0.6), vec3(1.9)), uSepia);
  }
  vec2 c = vUv - 0.5;
  float edge = smoothstep(0.28, 0.95, length(c * vec2(1.0, 0.9)) * 1.25);
  color *= 1.0 - edge * 0.42;
  color = mix(color, vec3(0.62, 0.05, 0.03), uHurt * (0.12 + edge * 0.75));
  gl_FragColor = linearToOutputTexel(vec4(color, 1.0));
}`;

interface Quality {
  /** The most pixels the scene is drawn with, whatever the window; the pixel art hides the upscale. */
  pixels: number;
  samples: number;
  glow: boolean;
  shadow: number;
}

const QUALITY: Quality[] = [
  { pixels: 2_100_000, samples: 4, glow: true, shadow: 2048 },
  { pixels: 1_300_000, samples: 2, glow: true, shadow: 2048 },
  { pixels: 930_000, samples: 2, glow: true, shadow: 1536 },
  { pixels: 640_000, samples: 2, glow: true, shadow: 1024 },
  { pixels: 420_000, samples: 0, glow: true, shadow: 1024 },
  { pixels: 300_000, samples: 0, glow: false, shadow: 512 },
];

export class Pipeline {
  private readonly sceneTarget = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
  private readonly glowTargets = this.pair();
  private readonly haloTargets = this.pair();
  private readonly shaftTarget = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false });
  private readonly quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  private readonly flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly bright = this.pass(BRIGHT, { tSource: null, uTexel: new THREE.Vector2() });
  private readonly blur = this.pass(BLUR, { tSource: null, uStep: new THREE.Vector2() });
  private readonly shafts = this.pass(SHAFTS, { tSource: null, uSun: new THREE.Vector3(), uAspect: 1 });
  private readonly finish = this.pass(FINISH, {
    tSource: null, tGlow: null, tHalo: null, tShafts: null, uShaftColor: new THREE.Color(), uNight: 0, uHurt: 0, uGlow: 1, uManga: 0, uNegative: 0, uSepia: 0, uTexel: new THREE.Vector2(),
  });
  private level = 1;
  private samples: number[] = [];
  private sampled = 0;
  private beforeStep = 0;
  private settled = false;
  private size = { width: 1, height: 1 };

  constructor(
    private readonly renderer: THREE.WebGLRenderer,
    private readonly scene: THREE.Scene,
    private readonly camera: THREE.Camera,
    private readonly shadowLight: THREE.DirectionalLight
  ) {
    this.quad.frustumCulled = false;
    this.renderer.toneMapping = THREE.NoToneMapping;
  }

  private pair() {
    return [0, 1].map(() => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false }));
  }

  private pass(fragmentShader: string, values: Record<string, unknown>) {
    return new THREE.ShaderMaterial({
      vertexShader: VERTEX,
      fragmentShader,
      depthTest: false,
      depthWrite: false,
      uniforms: Object.fromEntries(Object.entries(values).map(([name, value]) => [name, { value }])),
    });
  }

  private applyQuality() {
    const { pixels, samples, shadow } = QUALITY[this.level];
    const { width, height } = this.size;
    const ratio = Math.min(window.devicePixelRatio, Math.sqrt(pixels / (width * height)));
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(width, height, false);
    const w = Math.max(1, Math.floor(width * ratio));
    const h = Math.max(1, Math.floor(height * ratio));
    if (this.sceneTarget.samples !== samples) {
      this.sceneTarget.dispose();
      this.sceneTarget.samples = samples;
    }
    this.sceneTarget.setSize(w, h);
    for (const target of [...this.glowTargets, this.shaftTarget]) target.setSize(Math.ceil(w / 4), Math.ceil(h / 4));
    for (const target of this.haloTargets) target.setSize(Math.ceil(w / 14), Math.ceil(h / 14));
    this.bright.uniforms.uTexel.value.set(1 / w, 1 / h);
    this.finish.uniforms.uTexel.value.set(1 / w, 1 / h);
    this.shafts.uniforms.uAspect.value = width / height;

    const map = this.shadowLight.shadow;
    if (map.mapSize.x !== shadow) {
      map.mapSize.set(shadow, shadow);
      map.map?.dispose();
      map.map = null;
    }
  }

  resize(width: number, height: number) {
    this.size = { width, height };
    this.applyQuality();
  }

  /** Steps down when the machine can't hold a smooth rate; typing must never feel late. */
  measure(realDt: number) {
    if (this.settled || realDt > 0.4) return; // the tab was hidden, or there is nothing left to try
    this.samples.push(realDt);
    this.sampled += realDt;
    if (this.sampled < 1.2 || this.samples.length < 15) return;
    // the median, so that one hiccup while something loads doesn't cost the picture
    const typical = this.samples.sort((a, b) => a - b)[this.samples.length >> 1];
    this.samples = [];
    this.sampled = 0;
    if (this.beforeStep && typical > this.beforeStep * 0.95) {
      // drawing less changed nothing, so something else is the limit: give the picture back
      this.level--;
      this.settled = true;
      this.applyQuality();
    } else if (typical > 1 / 45 && this.level < QUALITY.length - 1) {
      this.beforeStep = typical;
      this.level++;
      this.applyQuality();
    } else {
      this.beforeStep = 0;
    }
  }

  /** Builds every material up front, hidden things included, so none has to be built in the middle of a cut. */
  warm() {
    this.renderer.setRenderTarget(this.sceneTarget);
    this.renderer.compile(this.scene, this.camera);
    this.renderer.setRenderTarget(null);
  }

  private run(material: THREE.ShaderMaterial, target: THREE.WebGLRenderTarget | null) {
    this.quad.material = material;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.quad, this.flat);
  }

  private soften([a, b]: THREE.WebGLRenderTarget[], source: THREE.Texture) {
    const { tSource, uStep } = this.blur.uniforms;
    tSource.value = source;
    uStep.value.set(1 / a.width, 0);
    this.run(this.blur, b);
    tSource.value = b.texture;
    uStep.value.set(0, 1 / a.height);
    this.run(this.blur, a);
  }

  render(state: { sun: THREE.Vector3; shaftColor: THREE.Color; night: number; hurt: number; manga: boolean; negative: number; sepia: number }) {
    const { renderer, sceneTarget, glowTargets, haloTargets, shaftTarget, finish } = this;
    renderer.setRenderTarget(sceneTarget);
    renderer.render(this.scene, this.camera);

    const { glow } = QUALITY[this.level];
    if (glow) {
      this.bright.uniforms.tSource.value = sceneTarget.texture;
      this.run(this.bright, glowTargets[0]);
      this.shafts.uniforms.tSource.value = glowTargets[0].texture;
      this.shafts.uniforms.uSun.value.copy(state.sun);
      this.run(this.shafts, shaftTarget);
      this.soften(glowTargets, glowTargets[0].texture);
      this.soften(haloTargets, glowTargets[0].texture);
    }

    const u = finish.uniforms;
    u.tSource.value = sceneTarget.texture;
    u.tGlow.value = glowTargets[0].texture;
    u.tHalo.value = haloTargets[0].texture;
    u.tShafts.value = shaftTarget.texture;
    u.uGlow.value = glow ? 1 : 0;
    u.uShaftColor.value.copy(state.shaftColor);
    u.uNight.value = state.night;
    u.uHurt.value = state.hurt;
    u.uManga.value = state.manga ? 1 : 0;
    u.uNegative.value = state.negative;
    u.uSepia.value = state.sepia;
    this.run(finish, null);
  }

  dispose() {
    for (const target of [this.sceneTarget, this.shaftTarget, ...this.glowTargets, ...this.haloTargets]) target.dispose();
    for (const material of [this.bright, this.blur, this.shafts, this.finish]) material.dispose();
    this.quad.geometry.dispose();
  }
}
