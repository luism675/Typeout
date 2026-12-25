import * as THREE from 'three';

/** Every surface is drawn by code at the same density, so the whole town reads as one piece of pixel art. */
export const TEXELS_PER_METER = 16;

type RGB = [number, number, number];

const rgb = (hex: string): RGB => [
  parseInt(hex.slice(0, 2), 16),
  parseInt(hex.slice(2, 4), 16),
  parseInt(hex.slice(4, 6), 16),
];
const ramp = (hexes: string) => hexes.split(' ').map(rgb);

export function seededRandom(seed: number) {
  let s = Math.imul(seed, 2654435761) >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5;
    s >>>= 0;
    return s / 4294967296;
  };
}

/** A drawing plus how high each pixel stands, from which the relief the light catches is derived. */
class PixelCanvas {
  readonly data: Uint8ClampedArray<ArrayBuffer>;
  readonly height01: Float32Array;

  constructor(
    readonly w: number,
    readonly h: number
  ) {
    this.data = new Uint8ClampedArray(w * h * 4);
    this.height01 = new Float32Array(w * h).fill(0.5);
  }

  private index(x: number, y: number) {
    const { w, h } = this;
    return (((y % h) + h) % h) * w + (((x % w) + w) % w);
  }

  set(x: number, y: number, [r, g, b]: RGB, height = 0.5, alpha = 255) {
    const i = this.index(x, y);
    this.data.set([r, g, b, alpha], i * 4);
    this.height01[i] = height;
  }

  rect(x: number, y: number, w: number, h: number, color: RGB, height = 0.5) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, color, height);
  }

  private finish(texture: THREE.Texture) {
    texture.magFilter = THREE.NearestFilter;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.generateMipmaps = true;
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.anisotropy = 4;
    texture.flipY = false;
    texture.needsUpdate = true;
    return texture;
  }

  /** Rows are flipped so that v = 1 is the top of the drawing. */
  private flipped(source: Uint8ClampedArray) {
    const row = this.w * 4;
    const out = new Uint8Array(source.length);
    for (let y = 0; y < this.h; y++) out.set(source.subarray(y * row, (y + 1) * row), (this.h - 1 - y) * row);
    return out;
  }

  color() {
    const texture = new THREE.DataTexture(this.flipped(this.data), this.w, this.h);
    texture.colorSpace = THREE.SRGBColorSpace;
    return this.finish(texture);
  }

  normal(strength: number) {
    const out = new Uint8ClampedArray(this.w * this.h * 4);
    const at = (x: number, y: number) => this.height01[this.index(x, y)];
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        const gx = (at(x + 1, y) - at(x - 1, y)) * strength;
        const gy = (at(x, y + 1) - at(x, y - 1)) * strength;
        const len = Math.hypot(gx, gy, 1);
        out.set(
          [(-gx / len) * 127 + 128, (gy / len) * 127 + 128, (1 / len) * 127 + 128, 255],
          (y * this.w + x) * 4
        );
      }
    }
    return this.finish(new THREE.DataTexture(this.flipped(out), this.w, this.h));
  }
}

/** Close to neutral: each building's own paint is multiplied over it. */
const WOOD = ramp('4b3f38 7d6e62 a69688 c1b1a1 d6c8b8 e8dccd');
const CRATE = ramp('4a2f1e 6b4630 9a6b47 b58257 cb9a6c dcb184');
const SHINGLE = ramp('3a3036 5f4e54 7d666a 957c7c ab9390');
const DIRT = ramp('9c7452 b08763 c29872 cfa67f dab48d e6c49e');
const ROCK = ramp('7a5546 976a54 b08063 c39576 d3aa89 e2bf9f');
const IRON = ramp('1c1c24 2b2c36 3f414d 5b5e6b 868a97');

const pick = (colors: RGB[], t: number) =>
  colors[Math.max(0, Math.min(colors.length - 1, Math.round(t)))];

function planks(seed: number, board: number) {
  const p = new PixelCanvas(64, 64);
  const r = seededRandom(seed);
  for (let y0 = 0; y0 < 64; y0 += board) {
    const tone = 2.6 + r() * 1.3;
    const joint = Math.floor(r() * 64);
    const grain = Array.from({ length: board }, () => r() - 0.5);
    for (let j = 0; j < board; j++) {
      for (let x = 0; x < 64; x++) {
        const gap = j === board - 1 || (x === joint && j < board - 1);
        let t = tone + grain[j] * 0.9 + (r() - 0.5) * 0.55;
        if (j === 0) t += 1;
        if (gap) t = 0;
        p.set(x, y0 + j, pick(WOOD, t), gap ? 0 : j === 0 ? 0.75 : 0.65 + grain[j] * 0.1);
      }
    }
    // nails either side of the joint, and the odd knot
    p.set(joint + 2, y0 + 1, WOOD[0], 0.3);
    p.set(joint - 2, y0 + 1, WOOD[0], 0.3);
    if (r() < 0.6) {
      const k = Math.floor(r() * 64);
      p.rect(k, y0 + 1, 2, 1, WOOD[1], 0.35);
      p.set(k + 2, y0 + 1, WOOD[0], 0.3);
    }
  }
  return p;
}

function shingles() {
  const p = new PixelCanvas(64, 64);
  const r = seededRandom(9);
  for (let row = 0; row < 16; row++) {
    for (let col = 0; col < 11; col++) {
      const tone = 1.8 + r() * 2;
      const x0 = col * 6 + (row % 2) * 3;
      for (let j = 0; j < 4; j++) {
        for (let i = 0; i < 6; i++) {
          const edge = j === 3 || i === 5;
          p.set(x0 + i, row * 4 + j, pick(SHINGLE, edge ? 0 : tone + (j === 0 ? 1 : 0)), edge ? 0 : 0.4 + j * 0.15);
        }
      }
    }
  }
  return p;
}

function dirt() {
  const size = 128;
  const p = new PixelCanvas(size, size);
  const r = seededRandom(4);
  const waves = Array.from({ length: 7 }, (_, i) => ({
    a: Math.floor(r() * 5) - 2,
    b: 1 + Math.floor(r() * 4) + (i > 3 ? 3 : 0),
    phase: r() * 6.28,
  }));
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const n = waves.reduce(
        (sum, w) => sum + Math.sin(((x * w.a + y * w.b) / size) * Math.PI * 2 + w.phase),
        0
      );
      const t = 2.9 + n * 0.32 + (r() - 0.5) * 1.1;
      p.set(x, y, pick(DIRT, t), 0.4 + n * 0.03 + r() * 0.12);
    }
  }
  for (let i = 0; i < 120; i++) {
    const x = Math.floor(r() * size);
    const y = Math.floor(r() * size);
    const w = 1 + Math.floor(r() * 3);
    p.rect(x, y, w, 1, DIRT[5], 1);
    p.rect(x, y + 1, w, 1, DIRT[0], 0.2);
  }
  return p;
}

function strata() {
  const p = new PixelCanvas(64, 64);
  const r = seededRandom(12);
  let tone = 3;
  for (let y = 0; y < 64; y++) {
    if (y % 5 === 0) tone = 1.4 + r() * 3.2;
    for (let x = 0; x < 64; x++) {
      const crack = (x * 7 + Math.floor(y / 9) * 13) % 23 === 0;
      const t = tone + (r() - 0.5) * 0.8 + (y % 5 === 0 ? 0.9 : 0) - (crack ? 1.6 : 0);
      p.set(x, y, pick(ROCK, t), crack ? 0 : y % 5 === 4 ? 0.2 : 0.6);
    }
  }
  return p;
}

function iron() {
  const p = new PixelCanvas(16, 16);
  const r = seededRandom(2);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p.set(x, y, pick(IRON, 1.6 + r() * 1.2));
  return p;
}

function crate() {
  const p = new PixelCanvas(16, 16);
  const r = seededRandom(5);
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) p.set(x, y, pick(CRATE, y % 4 === 3 ? 0 : 2.6 + r()), y % 4 === 3 ? 0 : 0.35);
  }
  for (let i = 0; i < 16; i++) {
    for (let k = -1; k <= 1; k++) if (i + k >= 0 && i + k < 16) p.set(i, i + k, CRATE[k === 1 ? 1 : 4], 0.7);
  }
  for (let i = 0; i < 16; i++) {
    for (const [x, y] of [[i, 0], [i, 1], [i, 14], [i, 15], [0, i], [1, i], [14, i], [15, i]]) {
      p.set(x, y, CRATE[x === 1 || y === 1 || x === 15 || y === 15 ? 2 : 5], 0.9);
    }
  }
  return p;
}

function cactus() {
  const p = new PixelCanvas(16, 16);
  const r = seededRandom(6);
  const green = ramp('24401f 35602a 4c7d33 6b9a3f 8fb552');
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const rib = x % 4;
      p.set(x, y, pick(green, [0, 2, 3, 2][rib] + (r() - 0.5)), [0, 0.6, 1, 0.6][rib]);
      if (rib === 2 && y % 4 === 1) p.set(x, y, [236, 232, 190], 1);
    }
  }
  return p;
}

/** Sash window; the emissive twin is what glows once the lamps are lit. */
function windowPane(glow: boolean) {
  const p = new PixelCanvas(20, 26);
  const frame = ramp('3a2418 6b4630 a37350');
  const glass = glow ? ramp('ffb347 ffd27a ffe9ad') : ramp('1f2f45 35506b 6f93a8');
  const wood = (c: RGB): RGB => (glow ? [0, 0, 0] : c);
  p.rect(0, 0, 20, 26, wood(frame[1]), 0.9);
  p.rect(0, 0, 20, 1, wood(frame[2]), 0.9);
  p.rect(1, 25, 18, 1, wood(frame[0]), 0.4);
  for (const [px, py] of [[2, 2], [11, 2], [2, 14], [11, 14]]) {
    for (let y = 0; y < 10; y++) {
      for (let x = 0; x < 7; x++) {
        const shine = !glow && (x + y === 7 || x + y === 8 || x + y === 11);
        const lit = glow ? 2 - y / 6 : shine ? 2 : y < 4 ? 1 : 0;
        p.set(px + x, py + y, pick(glass, lit), 0.2);
      }
    }
  }
  if (glow) {
    // curtains keep the light from being a flat panel
    for (let y = 2; y < 24; y++) {
      for (const x of [2, 3, 16, 17]) if (p.data[(y * 20 + x) * 4]) p.set(x, y, [196, 84, 38]);
    }
  }
  return p;
}

function door() {
  const p = new PixelCanvas(20, 36);
  const c = ramp('2b1a12 5a3824 7d5236 9b6b48');
  p.rect(0, 0, 20, 36, c[1], 0.8);
  p.rect(1, 1, 18, 34, c[2], 0.7);
  for (const [y, h] of [[3, 13], [19, 13]]) {
    for (const x of [3, 11]) {
      p.rect(x, y, 6, h, c[0], 0.2);
      p.rect(x + 1, y + 1, 5, h - 1, c[2], 0.5);
      p.rect(x + 1, y + h - 1, 5, 1, c[3], 0.6);
    }
  }
  p.rect(16, 18, 2, 2, [228, 182, 74], 1);
  return p;
}

/** Slatted half-door for the saloon. */
function batwing() {
  const p = new PixelCanvas(12, 18);
  const c = ramp('3d2417 7d4a2b a5673d c98650');
  p.rect(0, 0, 12, 18, c[2], 0.8);
  for (let y = 3; y < 15; y++) p.rect(2, y, 8, 1, c[y % 2 ? 0 : 3], y % 2 ? 0 : 1);
  p.rect(0, 0, 12, 1, c[3], 1);
  return p;
}

const toCanvasTexture = (canvas: HTMLCanvasElement) => {
  const texture = new THREE.CanvasTexture(canvas);
  texture.magFilter = THREE.NearestFilter;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
};

export function signTexture(text: string, background: string, ink: string) {
  const canvas = document.createElement('canvas');
  const g = canvas.getContext('2d', { willReadFrequently: true })!;
  const font = 'bold 13px Georgia, "Times New Roman", serif';
  g.font = font;
  canvas.width = Math.ceil(g.measureText(text).width) + 14;
  canvas.height = 20;
  g.font = font;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, canvas.width / 2, 11);
  // threshold the anti-aliased glyphs so the lettering is made of whole pixels
  const glyphs = g.getImageData(0, 0, canvas.width, canvas.height).data;
  g.fillStyle = ink;
  g.fillRect(0, 0, canvas.width, canvas.height);
  g.fillStyle = background;
  g.fillRect(1, 1, canvas.width - 2, canvas.height - 2);
  g.fillStyle = 'rgba(0,0,0,.16)';
  for (let y = 5; y < canvas.height; y += 5) g.fillRect(1, y, canvas.width - 2, 1);
  for (let y = 0; y < canvas.height; y++) {
    for (let x = 0; x < canvas.width; x++) {
      if (glyphs[(y * canvas.width + x) * 4 + 3] < 110) continue;
      g.fillStyle = 'rgba(0,0,0,.55)';
      g.fillRect(x + 1, y + 1, 1, 1);
      g.fillStyle = ink;
      g.fillRect(x, y, 1, 1);
    }
  }
  return { texture: toCanvasTexture(canvas), aspect: canvas.width / canvas.height };
}

/** Billowing cumulus in five flat tones; white here, coloured by the hour in the scene. */
export function cloudTexture(seed: number) {
  const w = 128;
  const h = 56;
  const r = seededRandom(seed);
  const puffs = Array.from({ length: 26 }, () => {
    const u = r() * 2 - 1;
    return {
      x: w / 2 + u * w * 0.38,
      y: h - 12 - (1 - u * u) * r() * 26,
      r: 5 + (1 - Math.abs(u)) * 9 * (0.5 + r()),
    };
  });
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const g = canvas.getContext('2d')!;
  const image = g.createImageData(w, h);
  for (let y = 0; y < h - 6; y++) {
    for (let x = 0; x < w; x++) {
      let light = -1;
      for (const p of puffs) {
        const dx = (x - p.x) / p.r;
        const dy = (y - p.y) / p.r;
        const d = dx * dx + dy * dy;
        if (d < 1) light = Math.max(light, Math.sqrt(1 - d) * 0.35 - dy * 0.42 - dx * 0.22 + 0.45);
      }
      if (light < 0) continue;
      const dither = ((x + y) & 1) * 0.08;
      const tone = 150 + Math.floor(Math.min(0.99, light + dither) * 5) * 26;
      image.data.set([tone, tone, Math.min(255, tone + 8), 255], (y * w + x) * 4);
    }
  }
  g.putImageData(image, 0, 0);
  return toCanvasTexture(canvas);
}

export function grassTexture() {
  const p = new PixelCanvas(16, 12);
  const r = seededRandom(21);
  const c = ramp('5d6a2a 7f8a37 a3a34b c7bd6a');
  for (let b = 0; b < 9; b++) {
    let x = 2 + Math.floor(r() * 12);
    const top = Math.floor(r() * 7);
    const lean = r() < 0.5 ? -1 : 1;
    for (let y = 11; y >= top; y--) {
      p.set(x, y, pick(c, 3 - (y - top) / 3));
      if (r() < 0.28) x = Math.max(1, Math.min(14, x + lean));
    }
  }
  return p.color();
}

export function tumbleweedTexture() {
  const p = new PixelCanvas(24, 24);
  const r = seededRandom(33);
  const c = ramp('5b3a20 7d5530 a17544 c39a62');
  for (let i = 0; i < 46; i++) {
    let a = r() * Math.PI * 2;
    let d = r() * 11;
    for (let k = 0; k < 9; k++) {
      p.set(Math.round(12 + Math.cos(a) * d), Math.round(12 + Math.sin(a) * d), pick(c, r() * 3.4));
      a += 0.16;
      d = Math.min(11, Math.max(1, d + r() * 1.6 - 0.8));
    }
  }
  return p.color();
}

export type SurfaceName =
  | 'planks' | 'floor' | 'shingles' | 'dirt' | 'rock' | 'iron' | 'crate' | 'cactus'
  | 'window' | 'windowLit' | 'door' | 'batwing';

/** `meters` is how much world one repeat covers; without it the drawing is fitted to each face. */
export interface Surface {
  material: THREE.MeshLambertMaterial;
  meters?: number;
}

export function createSurfaces(): Record<SurfaceName, Surface> {
  const surface = (canvas: PixelCanvas, relief: number, tiled = true): Surface => ({
    material: new THREE.MeshLambertMaterial({
      map: canvas.color(),
      normalMap: canvas.normal(relief),
      vertexColors: true,
    }),
    meters: tiled ? canvas.w / TEXELS_PER_METER : undefined,
  });
  const pane = windowPane(false);
  const windowLit = surface(pane, 1.2, false);
  windowLit.material.emissiveMap = windowPane(true).color();
  windowLit.material.emissive.set('#ffffff');
  return {
    planks: surface(planks(3, 4), 1.5),
    floor: surface(planks(8, 5), 1.2),
    shingles: surface(shingles(), 1.8),
    dirt: surface(dirt(), 1.6),
    rock: surface(strata(), 1.6),
    iron: surface(iron(), 0.4),
    crate: surface(crate(), 1.2, false),
    cactus: surface(cactus(), 1.3),
    window: surface(pane, 1.2, false),
    windowLit,
    door: surface(door(), 1.2, false),
    batwing: surface(batwing(), 1.2, false),
  };
}
