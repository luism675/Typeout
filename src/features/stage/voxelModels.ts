import * as THREE from 'three';
import type { WeaponId } from '@/features/loadout/weapons';
import type { StandId } from '@/features/stand/stands';
import { buildGeometry, VOXEL } from './voxelCowboy';

/** Letter of the drawings below → colour. */
const INK: Record<string, string> = {
  s: '8d97a5', S: 'c3ccd8', d: '3c424c', w: '7a4522', W: 'a5673a', g: 'd9a531', r: 'd3262b', R: '8f1519', y: 'fff2a0', o: 'ff8a1c', k: '1d1d1f',
};

interface Drawing {
  rows: string[];
  /** The pixel, from the bottom left, that goes in the hand (or on the bearer's neck). */
  origin: [number, number];
  depth: number;
  /** Size of its pixels against the cowboys'. */
  scale: number;
}

const WEAPONS: Record<WeaponId, Drawing> = {
  revolver: {
    rows: ['.d.......s', '.dsssssssS', 'wdSSSssss.', 'wwdSSd....', 'ww.d......', 'ww........'],
    origin: [1, 2], depth: 1, scale: 0.55,
  },
  twins: {
    rows: ['.g.......g', '.gSSSSSSSS', 'WgSSSSSSS.', 'WWgSSg....', 'WW.g......', 'WW........'],
    origin: [1, 2], depth: 1, scale: 0.55,
  },
  knives: {
    rows: ['....d.......', '....dSSSSSS.', 'wWwWdSSSSSSS', '....dssssss.', '....d.......'],
    origin: [2, 2], depth: 0.5, scale: 0.5,
  },
  shotgun: {
    rows: ['.....ddsssssssssss', '...wwddSSSSSSSSSSS', 'wwwwwddsWWWWWsssss', 'wwww..d.WWWWW.....', 'ww................'],
    origin: [5, 1], depth: 1.5, scale: 0.6,
  },
  rifle: {
    rows: ['.......kkkkk..........', '......ggdssssssssssssS', '...wwwggdWWWWWWWWsss..', 'wwwwwwgg.dd...........', 'wwww...d..............', 'ww.....d..............'],
    origin: [6, 2], depth: 1, scale: 0.6,
  },
  dynamite: {
    rows: ['..........y', '.........o.', 'rrrRrrrrk..', 'rrrkrrrkk..', 'RRRkRRRR...', 'rrrkrrrr...', 'RRRkRRRR...'],
    origin: [3, 2], depth: 2, scale: 0.55,
  },
};

/** What sets each Stand apart from its bearer, drawn behind its head and back. The first one needs nothing. */
const CRESTS: Partial<Record<StandId, Drawing>> = {
  sun: {
    rows: ['.....y.....', '.y...y...y.', '..y.ooo.y..', '...ooooo...', '..oo...oo..', 'yyoo...ooyy', '..oo...oo..', '...ooooo...', '..y.ooo.y..', '.y...y...y.', '.....y.....'],
    origin: [5, 4], depth: 0.5, scale: 1,
  },
  moon: {
    rows: ['....SSSS...', '..SSSSS....', '.SSSS......', '.SSS.......', 'SSSS.......', 'SSSS.......', 'SSSS.......', '.SSS.......', '.SSSS......', '..SSSSS....', '....SSSS...'],
    origin: [5, 4], depth: 0.5, scale: 1.1,
  },
  thunder: {
    rows: ['y.........y', 'yy.......yy', '.yy.....yy.', '..yy...yy..', '.yyy...yyy.', '..yy...yy..', '...y...y...'],
    origin: [5, 0], depth: 0.5, scale: 1,
  },
};

const cache = new Map<Drawing, THREE.BufferGeometry>();

function geometryOf(drawing: Drawing) {
  const known = cache.get(drawing);
  if (known) return known;
  const { rows, origin, depth } = drawing;
  const voxels = rows.flatMap((row, i) =>
    [...row].flatMap((ink, x) => (ink === '.' ? [] : [{ x: x - origin[0], y: rows.length - 1 - i - origin[1], color: INK[ink] }]))
  );
  const geometry = buildGeometry(voxels, new Map(voxels.map(({ x, y }) => [`${x},${y}`, depth])), {});
  cache.set(drawing, geometry);
  return geometry;
}

const metal = new THREE.MeshLambertMaterial({ vertexColors: true });
const light = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });

export function createWeapon(id: WeaponId) {
  const mesh = new THREE.Mesh(geometryOf(WEAPONS[id]), metal);
  mesh.scale.setScalar(WEAPONS[id].scale);
  mesh.castShadow = true;
  const weapon = new THREE.Group().add(mesh);
  if (id === 'twins') {
    const other = mesh.clone();
    other.position.set(-1.5 * VOXEL, 0.8 * VOXEL, -4 * VOXEL);
    weapon.add(other);
  }
  return weapon;
}

export function createCrest(id: StandId) {
  const drawing = CRESTS[id];
  if (!drawing) return null;
  const mesh = new THREE.Mesh(geometryOf(drawing), light);
  mesh.scale.setScalar(drawing.scale);
  return mesh;
}
