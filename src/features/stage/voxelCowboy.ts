import * as THREE from 'three';
import frames from './spriteFrames.json';

/**
 * The original pixel-art cowboys, given a body: every sprite pixel becomes a voxel whose depth follows
 * the outline, so the same drawings catch the light, throw shadows and can be seen at an angle.
 */
export const VOXEL = 0.112;

type Clip = 'idle' | 'draw' | 'shoot' | 'die';
type Who = 'blue' | 'red';

const LEG_ROWS = 5;
const HAT_COLORS = new Set(['723e17', '8e5328']);
const FRAME_SECONDS: Record<Clip, number> = { idle: 0.24, draw: 0.05, shoot: 0.07, die: 0.1 };

/** Shirt, cape and hat recolours, so a horde is a gang and not one man five times. */
const OUTFITS: Record<string, string>[] = [
  {},
  { e81e1e: '3f9b4f', ae1313: '2a6b3a', '482306': '2d3324' },
  { e81e1e: 'e0a52c', ae1313: 'a8701a', '482306': '55301c' },
  { e81e1e: '9a55c4', ae1313: '653089', '482306': '2b2038' },
];
export const OUTFIT_COUNT = OUTFITS.length;

interface Voxel {
  x: number;
  y: number;
  color: string;
}

function readFrame(who: Who, clip: Clip, index: number): Voxel[] {
  const flat = frames[who][clip][index];
  const out: Voxel[] = [];
  for (let i = 0; i < flat.length; i += 3) {
    out.push({ x: flat[i], y: flat[i + 1], color: frames.palette[flat[i + 2]] });
  }
  return out;
}

/** Half-depth of a pixel, as if each run of pixels it sits in were the front of something round. */
function depths(voxels: Voxel[], standing: boolean) {
  const filled = new Set(voxels.map((v) => `${v.x},${v.y}`));
  const top = Math.max(...voxels.map((v) => v.y));
  const run = (x: number, y: number, dx: number, dy: number) => {
    let a = 0;
    let b = 0;
    while (filled.has(`${x - dx * (a + 1)},${y - dy * (a + 1)}`)) a++;
    while (filled.has(`${x + dx * (b + 1)},${y + dy * (b + 1)}`)) b++;
    const half = (a + b + 1) / 2;
    return Math.sqrt(Math.max(0.25, half * half - (a + 0.5 - half) ** 2));
  };
  const out = new Map<string, number>();
  for (const v of voxels) {
    const row = run(v.x, v.y, 1, 0);
    const column = run(v.x, v.y, 0, 1);
    const hat = HAT_COLORS.has(v.color) && (!standing || v.y >= top - 3);
    const depth = hat ? Math.min(standing ? row : Math.max(row, column), 4.6) : Math.min(row, column, 2.3);
    out.set(`${v.x},${v.y}`, Math.max(0.5, Math.round(depth * 2) / 2));
  }
  return out;
}

function buildGeometry(voxels: Voxel[], depth: Map<string, number>, outfit: Record<string, string>, pivotY = 0) {
  const position: number[] = [];
  const normal: number[] = [];
  const color: number[] = [];
  const c = new THREE.Color();
  const own = new Map(voxels.map((v) => [`${v.x},${v.y}`, depth.get(`${v.x},${v.y}`)!]));
  const quad = (corners: number[][], n: number[]) => {
    for (const i of [0, 1, 2, 0, 2, 3]) {
      position.push(...corners[i].map((value) => value * VOXEL));
      normal.push(...n);
      color.push(c.r, c.g, c.b);
    }
  };
  for (const { x, y, color: hex } of voxels) {
    const d = own.get(`${x},${y}`)!;
    // a touch of per-voxel variation keeps big flat areas from looking like plastic
    c.set(`#${outfit[hex] ?? hex}`).multiplyScalar(0.94 + (((x * 7 + y * 13) % 5) + 5) % 5 * 0.03);
    const x0 = x - 0.5;
    const x1 = x + 0.5;
    const y0 = y - pivotY;
    const y1 = y0 + 1;
    quad([[x0, y0, d], [x1, y0, d], [x1, y1, d], [x0, y1, d]], [0, 0, 1]);
    quad([[x1, y0, -d], [x0, y0, -d], [x0, y1, -d], [x1, y1, -d]], [0, 0, -1]);
    const exposed = (nx: number, ny: number) => (own.get(`${nx},${ny}`) ?? 0) < d;
    if (exposed(x + 1, y)) quad([[x1, y0, d], [x1, y0, -d], [x1, y1, -d], [x1, y1, d]], [1, 0, 0]);
    if (exposed(x - 1, y)) quad([[x0, y0, -d], [x0, y0, d], [x0, y1, d], [x0, y1, -d]], [-1, 0, 0]);
    if (exposed(x, y + 1)) quad([[x0, y1, d], [x1, y1, d], [x1, y1, -d], [x0, y1, -d]], [0, 1, 0]);
    if (exposed(x, y - 1)) quad([[x0, y0, -d], [x1, y0, -d], [x1, y0, d], [x0, y0, d]], [0, -1, 0]);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  return geometry;
}

interface CowboyModel {
  clips: Record<Clip, THREE.BufferGeometry[]>;
  torso: THREE.BufferGeometry[];
  backLeg: THREE.BufferGeometry;
  frontLeg: THREE.BufferGeometry;
}

const modelCache = new Map<string, CowboyModel>();

function getModel(who: Who, outfitIndex: number): CowboyModel {
  const key = `${who}${outfitIndex}`;
  const cached = modelCache.get(key);
  if (cached) return cached;

  const outfit = OUTFITS[outfitIndex];
  const clip = (name: Clip) =>
    frames[who][name].map((_, i) => {
      const voxels = readFrame(who, name, i);
      return buildGeometry(voxels, depths(voxels, name !== 'die' || i === 0), outfit);
    });

  // For walking, the legs of the standing pose are cut off at the hip so they can swing.
  const isCape = (v: Voxel) => v.color === '482306';
  const isLeg = (v: Voxel) => v.y < LEG_ROWS && !isCape(v);
  const torso = frames[who].idle.map((_, i) => {
    const voxels = readFrame(who, 'idle', i);
    const depth = depths(voxels, true);
    return buildGeometry(voxels.filter((v) => !isLeg(v)), depth, outfit);
  });
  const standing = readFrame(who, 'idle', 0);
  const legs = standing.filter(isLeg);
  const middle = (Math.min(...legs.map((v) => v.x)) + Math.max(...legs.map((v) => v.x))) / 2;
  const legDepth = depths(legs, false);
  const leg = (part: Voxel[]) => buildGeometry(part, legDepth, outfit, LEG_ROWS);

  const model: CowboyModel = {
    clips: { idle: clip('idle'), draw: clip('draw'), shoot: clip('shoot'), die: clip('die') },
    torso,
    backLeg: leg(legs.filter((v) => v.x < middle)),
    frontLeg: leg(legs.filter((v) => v.x >= middle)),
  };
  modelCache.set(key, model);
  return model;
}

export class VoxelCowboy {
  readonly root = new THREE.Group();
  /** Where the bullet leaves, in the root's own space. */
  static readonly MUZZLE = new THREE.Vector3(7 * VOXEL, 8.5 * VOXEL, 0);

  private readonly rig = new THREE.Group();
  private readonly body: THREE.Mesh;
  private readonly legs: THREE.Mesh[];
  private readonly material = new THREE.MeshLambertMaterial({ vertexColors: true });
  private readonly model: CowboyModel;
  private clip: Clip | 'walk' = 'idle';
  private clock = Math.random();
  private recoil = 0;
  private flinch = 0;
  private stride = 0;
  onStep?: () => void;

  constructor(who: Who, outfit = 0) {
    this.model = getModel(who, outfit);
    this.body = new THREE.Mesh(this.model.clips.idle[0], this.material);
    this.legs = [this.model.backLeg, this.model.frontLeg].map((g) => new THREE.Mesh(g, this.material));
    for (const leg of this.legs) {
      leg.position.y = LEG_ROWS * VOXEL;
      leg.visible = false;
    }
    for (const mesh of [this.body, ...this.legs]) mesh.castShadow = mesh.receiveShadow = true;
    this.rig.add(this.body, ...this.legs);
    this.root.add(this.rig);
  }

  play(clip: Clip | 'walk') {
    if (this.clip === clip && clip !== 'shoot') return;
    this.clip = clip;
    this.clock = 0;
    if (clip === 'shoot') this.recoil = 1;
    for (const leg of this.legs) leg.visible = clip === 'walk';
  }

  hit() {
    this.flinch = 1;
  }

  update(dt: number, walkSpeed = 0) {
    this.clock += dt;
    this.recoil = Math.max(0, this.recoil - dt * 4.5);
    this.flinch = Math.max(0, this.flinch - dt * 2.6);

    let lift = 0;
    let lean = 0;
    if (this.clip === 'walk') {
      const before = Math.floor(this.stride / Math.PI);
      this.stride += dt * (3.4 + walkSpeed * 4.2);
      if (Math.floor(this.stride / Math.PI) !== before) this.onStep?.();
      const swing = Math.sin(this.stride) * 0.55;
      this.legs[0].rotation.z = swing;
      this.legs[1].rotation.z = -swing;
      lift = Math.abs(Math.cos(this.stride)) * 0.05 - 0.03;
      lean = -0.05 + Math.sin(this.stride * 2) * 0.02;
      this.body.geometry = this.model.torso[Math.floor(this.clock / 0.16) % this.model.torso.length];
      this.body.rotation.y = Math.sin(this.stride) * 0.12;
    } else {
      const set = this.model.clips[this.clip];
      const index = Math.floor(this.clock / FRAME_SECONDS[this.clip]);
      this.body.geometry = set[this.clip === 'idle' ? index % set.length : Math.min(index, set.length - 1)];
      this.body.rotation.y = 0;
      if (this.clip !== 'die') lean = Math.sin(this.clock * 1.7) * 0.012;
    }
    const kick = this.recoil * this.recoil;
    const jolt = Math.sin(this.flinch * Math.PI);
    this.rig.position.set(-kick * 0.16 - jolt * 0.28, lift, 0);
    this.rig.rotation.z = lean + kick * 0.13 + jolt * 0.24;
    this.material.emissive.setRGB(this.flinch * 0.55, this.flinch * 0.06, this.flinch * 0.03);
  }

  muzzle(target: THREE.Vector3) {
    return this.root.localToWorld(target.copy(VoxelCowboy.MUZZLE));
  }

  dispose() {
    this.material.dispose();
    this.root.removeFromParent();
  }
}
