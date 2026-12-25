import * as THREE from 'three';
import { MeshBatch } from './meshBatch';
import {
  createSurfaces, grassTexture, seededRandom, signTexture, tumbleweedTexture,
  type Surface, type SurfaceName,
} from './pixelTextures';

interface Building {
  x: number;
  z: number;
  heading?: number;
  width: number;
  height: number;
  depth: number;
  wall: string;
  trim: string;
  sign: string;
  signColors: [string, string];
  floors?: 1 | 2;
  saloon?: boolean;
  peaked?: boolean;
}

/** Two blocks face the duel; behind them the main street runs away towards the sunset. */
const BUILDINGS: Building[] = [
  { x: -12.6, z: -7.6, width: 5.4, height: 4.7, depth: 5, wall: '#d8c6ae', trim: '#7f9a8e', sign: 'BANK', signColors: ['#2f5a4e', '#f3dc9a'] },
  { x: -6.7, z: -7.6, width: 6, height: 6.1, depth: 6, wall: '#e08a5c', trim: '#f0d3a0', sign: 'SALOON', signColors: ['#8d2a22', '#ffdf8e'], floors: 2, saloon: true },
  { x: 6.5, z: -7.6, width: 5.6, height: 5.9, depth: 6, wall: '#7fa3a6', trim: '#efe2c0', sign: 'HOTEL', signColors: ['#274a63', '#f6e3ae'], floors: 2 },
  { x: 12.4, z: -7.6, width: 5.6, height: 4.4, depth: 5, wall: '#c9a06a', trim: '#8a3f32', sign: 'SHERIFF', signColors: ['#3a2a22', '#ffd873'] },
  { x: -7.4, z: -17.5, heading: Math.PI / 2, width: 6, height: 5, depth: 5, wall: '#b8b98c', trim: '#6b4b3a', sign: 'GENERAL STORE', signColors: ['#5a3f22', '#f5e2b0'] },
  { x: 7.4, z: -17.5, heading: -Math.PI / 2, width: 6, height: 5.4, depth: 5, wall: '#c98074', trim: '#f0dcb4', sign: 'BARBER', signColors: ['#efe3c4', '#a3312a'] },
  { x: -7.4, z: -25, heading: Math.PI / 2, width: 6.4, height: 4.4, depth: 5, wall: '#a98f7a', trim: '#5d4636', sign: 'LIVERY', signColors: ['#4a3626', '#f1d59a'], peaked: true },
  { x: 7.4, z: -25, heading: -Math.PI / 2, width: 6.4, height: 4.8, depth: 5, wall: '#8fa27a', trim: '#e9d6a8', sign: 'ASSAY', signColors: ['#30472f', '#f0dfa4'] },
];

const LAMPS: [number, number][] = [[-3.55, -4.1], [3.6, -4.1], [-10.2, -4.1], [10, -4.1]];

export interface Town {
  root: THREE.Group;
  surfaces: Record<SurfaceName, Surface>;
  lampLights: THREE.PointLight[];
  tumbleweeds: THREE.Object3D[];
  /** 0 = the lamps are out, 1 = full night. */
  setLampGlow(amount: number, time: number): void;
  update(dt: number, time: number, wind: number): void;
  /** A gunshot rattles the doors, the signs and the horse. */
  startle(): void;
}

export function createTown(): Town {
  const surfaces = createSurfaces();
  const root = new THREE.Group();
  const batch = new MeshBatch(surfaces);
  const random = seededRandom(77);
  const updaters: ((dt: number, time: number, wind: number) => void)[] = [];
  let shock = 0;

  const mesh = (geometry: THREE.BufferGeometry, material: THREE.Material, parent: THREE.Object3D = root) => {
    const m = new THREE.Mesh(geometry, material);
    m.castShadow = m.receiveShadow = true;
    parent.add(m);
    return m;
  };
  /** Moving props are little batches of their own, hung from a pivot. */
  const prop = (parent: THREE.Object3D, draw: (b: MeshBatch) => void) => {
    const b = new MeshBatch(surfaces);
    draw(b);
    const group = b.build();
    parent.add(group);
    return group;
  };

  // --- ground -------------------------------------------------------------
  const ground = new THREE.PlaneGeometry(240, 240, 1, 1);
  const groundUv = ground.attributes.uv;
  for (let i = 0; i < groundUv.count; i++) groundUv.setXY(i, groundUv.getX(i) * 30, groundUv.getY(i) * 30);
  ground.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(12).fill(1), 3));
  const groundMesh = mesh(ground, surfaces.dirt.material);
  groundMesh.rotation.x = -Math.PI / 2;
  groundMesh.castShadow = false;
  // wagon ruts down the main street and across the front
  for (const x of [-1.1, 0.7]) batch.box('dirt', [x, 0.004, -20], [0.28, 0.012, 34], { tint: '#c4ab98' });
  for (const z of [2.7, 4.3]) batch.box('dirt', [0, 0.004, z], [46, 0.012, 0.26], { tint: '#c8b09d' });

  // --- buildings ----------------------------------------------------------
  const signs: { pivot: THREE.Group; phase: number }[] = [];
  const doors: { pivot: THREE.Group; side: number }[] = [];
  let doorSwing = 0;

  const addBuilding = (b: Building) => {
    const { width: w, height: h, depth: d, wall, trim } = b;
    const heading = b.heading ?? 0;
    const front = d / 2;
    const deck = 0.28;
    const porch = 1.9;
    const porchTop = 2.75;
    const windowAt = (x: number, y: number, z: number, lit: boolean, ww = 1, wh = 1.3) => {
      batch.box(lit ? 'windowLit' : 'window', [x, y, z], [ww, wh, 0.12]);
      batch.box('planks', [x, y - wh / 2 - 0.06, z + 0.06], [ww + 0.24, 0.1, 0.2], { tint: trim });
      batch.box('planks', [x, y + wh / 2 + 0.06, z + 0.04], [ww + 0.24, 0.12, 0.16], { tint: trim });
    };

    batch.at(b.x, 0, b.z, heading, () => {
      batch.box('planks', [0, h / 2, 0], [w, h, d], { tint: wall, grounded: 0.35 });
      if (b.peaked) {
        const slope = Math.atan2(1.7, w / 2);
        const length = Math.hypot(1.7, w / 2) + 0.5;
        for (const s of [-1, 1]) {
          batch.box('shingles', [(s * w) / 4, h + 0.72, 0], [length, 0.14, d + 0.7], { rz: -s * slope });
        }
        for (let i = 0; i < 8; i++) {
          const y = i * 0.2;
          batch.box('planks', [0, h + y + 0.1, front - 0.12], [w * (1 - (y + 0.1) / 1.7), 0.2, 0.2], { tint: wall });
        }
      } else {
        // the false front every frontier shop hid its shed behind
        batch.box('planks', [0, h + 0.45, front - 0.1], [w + 0.1, 1.3, 0.24], { tint: wall });
        batch.box('planks', [0, h + 1.16, front], [w + 0.44, 0.2, 0.5], { tint: trim });
        batch.box('planks', [0, h - 0.2, front + 0.04], [w + 0.2, 0.14, 0.24], { tint: trim });
        for (let i = 0; i <= 6; i++) {
          batch.box('planks', [-w / 2 + (w * i) / 6, h + 0.98, front + 0.12], [0.12, 0.2, 0.2], { tint: trim });
        }
        batch.box('shingles', [0, h + 0.05, -0.2], [w + 0.2, 0.12, d], { rx: 0.05 });
      }
      for (const s of [-1, 1]) {
        batch.box('planks', [(s * w) / 2, h / 2, front], [0.2, h, 0.2], { tint: trim, grounded: 0.3 });
      }

      // boardwalk, porch posts and awning
      batch.box('floor', [0, deck / 2, front + porch / 2], [w + 0.3, deck, porch], { tint: '#c79f78' });
      batch.box('floor', [0, deck / 4, front + porch + 0.2], [1.6, deck / 2, 0.42], { tint: '#b48c66' });
      batch.box('shingles', [0, porchTop + 0.16, front + porch / 2 + 0.05], [w + 0.5, 0.1, porch + 0.35], { rx: 0.17 });
      batch.box('planks', [0, porchTop - 0.06, front + porch - 0.12], [w + 0.3, 0.18, 0.14], { tint: trim });
      const bay = (w - 0.3) / 2;
      for (const x of [-bay, -0.95, 0.95, bay]) {
        batch.box('planks', [x, deck + (porchTop - deck) / 2, front + porch - 0.12], [0.15, porchTop - deck, 0.15], { tint: trim });
        for (const s of [-1, 1]) {
          batch.box('planks', [x + s * 0.17, porchTop - 0.3, front + porch - 0.12], [0.07, 0.42, 0.07], { tint: trim, rz: s * -0.8 });
        }
      }
      for (const s of [-1, 1]) {
        const middle = (s * (bay + 0.95)) / 2;
        const rail = bay - 0.95;
        batch.box('planks', [middle, deck + 0.82, front + porch - 0.12], [rail, 0.09, 0.1], { tint: trim });
        batch.box('planks', [middle, deck + 0.18, front + porch - 0.12], [rail, 0.07, 0.08], { tint: trim });
        for (let i = 1; i < 7; i++) {
          batch.box('planks', [s * (0.95 + (rail * i) / 7), deck + 0.5, front + porch - 0.12], [0.05, 0.6, 0.05], { tint: trim });
        }
        windowAt(s * w * 0.3, 1.62, front + 0.03, b.saloon || random() < 0.7);
      }

      if (b.saloon) {
        batch.box('windowLit', [0, 1.5, front + 0.005], [1.3, 2.4, 0.04]);
        batch.box('planks', [0, 2.62, front + 0.08], [1.7, 0.16, 0.2], { tint: trim });
        for (const s of [-1, 1]) batch.box('planks', [s * 0.74, 1.45, front + 0.08], [0.16, 2.35, 0.2], { tint: trim });
      } else {
        batch.box('door', [0, 1.4, front + 0.04], [1.15, 2.2, 0.12]);
        batch.box('planks', [0, 2.58, front + 0.08], [1.4, 0.14, 0.2], { tint: trim });
      }

      if (b.floors === 2) {
        for (let i = 0; i < 3; i++) windowAt((i - 1) * w * 0.31, 4.35, front + 0.03, random() < 0.6, 0.95, 1.25);
      }

      batch.box('planks', [w * 0.28, h + 0.9, -d * 0.2], [0.6, 1.7, 0.6], { tint: '#9a6a5a' });
      batch.box('iron', [w * 0.28, h + 1.8, -d * 0.2], [0.76, 0.14, 0.76]);
    });

    const local = new THREE.Group();
    local.position.set(b.x, 0, b.z);
    local.rotation.y = heading;
    root.add(local);

    const { texture, aspect } = signTexture(b.sign, ...b.signColors);
    const signHeight = Math.min(0.92, (w - 0.8) / aspect);
    const board = mesh(
      new THREE.BoxGeometry(signHeight * aspect, signHeight, 0.1),
      new THREE.MeshLambertMaterial({ map: texture }),
      local
    );
    board.position.set(0, b.peaked ? h - 0.45 : h + 0.45, front + 0.1);

    // a smaller board on chains under the awning, free to swing
    const pivot = new THREE.Group();
    pivot.position.set(-w * 0.3, porchTop - 0.1, front + porch + 0.02);
    local.add(pivot);
    const small = mesh(new THREE.BoxGeometry(0.34 * aspect, 0.34, 0.06), board.material, pivot);
    small.position.y = -0.42;
    for (const s of [-1, 1]) {
      const chain = mesh(new THREE.BoxGeometry(0.03, 0.26, 0.03), surfaces.iron.material, pivot);
      chain.geometry.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(72).fill(1), 3));
      chain.position.set(s * 0.13 * aspect, -0.13, 0);
    }
    signs.push({ pivot, phase: b.x + b.z });

    if (b.saloon) {
      for (const s of [-1, 1]) {
        const hinge = new THREE.Group();
        hinge.position.set(s * 0.65, 1.35, front + 0.1);
        local.add(hinge);
        prop(hinge, (p) => p.box('batwing', [-s * 0.32, 0, 0], [0.62, 1.15, 0.07]));
        doors.push({ pivot: hinge, side: s });
      }
    }
  };
  BUILDINGS.forEach(addBuilding);

  updaters.push((dt, time, wind) => {
    for (const { pivot, phase } of signs) {
      pivot.rotation.x = Math.sin(time * 1.9 + phase) * (0.05 + wind * 0.1) + Math.sin(time * 17 + phase) * shock * 0.3;
      pivot.rotation.z = Math.sin(time * 1.3 + phase * 2) * 0.025;
    }
    if (Math.random() < dt * 0.09) doorSwing = Math.max(doorSwing, 0.75);
    doorSwing *= Math.exp(-dt * 0.9);
    for (const { pivot, side } of doors) {
      pivot.rotation.y = side * Math.sin(time * 5.2 + side * 0.4) * (doorSwing + shock * 0.5 + wind * 0.04);
    }
  });

  // --- church closing the street -------------------------------------------
  batch.at(3.4, 0, -41, 0, () => {
    batch.box('planks', [0, 2.4, -3], [5, 4.8, 8], { tint: '#e6dccb', grounded: 0.3 });
    for (const s of [-1, 1]) batch.box('shingles', [s * 1.35, 5.75, -3], [3.6, 0.16, 8.5], { rz: -s * 0.72 });
    batch.box('planks', [0, 4, 1.4], [2, 8, 2], { tint: '#efe6d6', grounded: 0.3 });
    batch.box('windowLit', [0, 6.6, 2.42], [0.9, 1.3, 0.06]);
    batch.box('door', [0, 1.2, 2.43], [1.2, 2.3, 0.08]);
    batch.prism('shingles', [0, 8, 1.4], 1.7, 0.05, 2.8, 4);
    batch.box('planks', [0, 11.3, 1.4], [0.12, 1.2, 0.12], { tint: '#efe6d6' });
    batch.box('planks', [0, 11.45, 1.4], [0.6, 0.12, 0.12], { tint: '#efe6d6' });
  });

  // --- water tower ----------------------------------------------------------
  batch.at(17.4, 0, -11, 0.3, () => {
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      batch.box('planks', [x * 1.15, 2.7, z * 1.15], [0.22, 5.5, 0.22], { tint: '#a98d74', rz: x * 0.05, rx: -z * 0.05 });
    }
    batch.box('planks', [0, 5.4, 0], [3.3, 0.2, 3.3], { tint: '#9c8068' });
    batch.prism('planks', [0, 5.5, 0], 1.6, 1.5, 2.5, 10, '#c29a78');
    batch.prism('iron', [0, 6.1, 0], 1.64, 1.64, 0.1, 10);
    batch.prism('iron', [0, 7.2, 0], 1.58, 1.58, 0.1, 10);
    batch.prism('shingles', [0, 8, 0], 1.9, 0.1, 1.1, 10);
  });

  // --- windmill --------------------------------------------------------------
  batch.at(-17.6, 0, -10.5, 0.35, () => {
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      batch.box('planks', [x * 0.62, 3.6, z * 0.62], [0.16, 7.4, 0.16], { tint: '#a08874', rz: x * 0.09, rx: -z * 0.09 });
    }
    for (const y of [1.6, 3.4, 5.2]) batch.box('planks', [0, y, 0.95 - y * 0.08], [1.9 - y * 0.16, 0.1, 0.1], { tint: '#a08874' });
  });
  const windmill = new THREE.Group();
  windmill.position.set(-17.4, 7.5, -10);
  windmill.rotation.y = 0.35;
  root.add(windmill);
  const rotor = new THREE.Group();
  windmill.add(rotor);
  prop(rotor, (b) => {
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      b.box('planks', [Math.cos(a) * 1.05, Math.sin(a) * 1.05, 0], [1.25, 0.42, 0.05], { tint: i % 5 ? '#d9cdb8' : '#b8503c', rz: a, rx: 0.35 });
    }
    b.box('iron', [0, 0, 0.05], [0.35, 0.35, 0.3]);
  });
  prop(windmill, (b) => b.box('planks', [0, 0, -1.3], [0.06, 0.8, 1.6], { tint: '#b8503c' }));
  updaters.push((dt, time, wind) => {
    rotor.rotation.z -= dt * (0.5 + wind * 1.7);
    windmill.rotation.y = 0.35 + Math.sin(time * 0.17) * 0.14;
  });

  // --- lamp posts -------------------------------------------------------------
  const lampLights: THREE.PointLight[] = [];
  const flameMaterial = new THREE.MeshBasicMaterial({ color: '#000000' });
  const lanterns: THREE.Group[] = [];
  LAMPS.forEach(([x, z], i) => {
    const arm = x < 0 ? 1 : -1;
    batch.box('iron', [x, 1.55, z], [0.13, 3.1, 0.13]);
    batch.box('iron', [x, 0.12, z], [0.34, 0.24, 0.34]);
    batch.box('iron', [x + arm * 0.3, 3.05, z], [0.72, 0.08, 0.08]);
    const pivot = new THREE.Group();
    pivot.position.set(x + arm * 0.58, 3.02, z);
    root.add(pivot);
    prop(pivot, (b) => {
      b.box('iron', [0, -0.14, 0], [0.3, 0.07, 0.3]);
      b.box('iron', [0, -0.58, 0], [0.26, 0.06, 0.26]);
      b.box('iron', [0, -0.05, 0], [0.04, 0.14, 0.04]);
      for (const [cx, cz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b.box('iron', [cx * 0.11, -0.36, cz * 0.11], [0.03, 0.4, 0.03]);
    });
    const flame = mesh(new THREE.BoxGeometry(0.16, 0.32, 0.16), flameMaterial, pivot);
    flame.position.y = -0.37;
    flame.castShadow = false;
    lanterns.push(pivot);
    const light = new THREE.PointLight('#ff9d47', 0, 11, 1.5);
    light.position.set(x + arm * 0.58, 2.55, z + 0.35);
    light.userData.phase = i * 2.4;
    root.add(light);
    lampLights.push(light);
  });
  updaters.push((_, time, wind) => {
    lanterns.forEach((l, i) => {
      l.rotation.z = Math.sin(time * 1.6 + i * 1.8) * (0.04 + wind * 0.09) + Math.sin(time * 14 + i) * shock * 0.12;
      l.rotation.x = Math.sin(time * 1.2 + i) * 0.04;
    });
  });

  // --- moths, which only come out for the lamps ----------------------------------
  const mothGeometry = new THREE.BufferGeometry();
  const MOTHS = 28;
  mothGeometry.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(MOTHS * 3), 3));
  const mothMaterial = new THREE.PointsMaterial({ color: '#ffe0a0', size: 0.045, transparent: true, opacity: 0 });
  const moths = new THREE.Points(mothGeometry, mothMaterial);
  moths.frustumCulled = false;
  root.add(moths);
  updaters.push((_, time) => {
    if (mothMaterial.opacity < 0.02) return;
    const p = mothGeometry.attributes.position;
    for (let i = 0; i < MOTHS; i++) {
      const l = lampLights[i % lampLights.length].position;
      const s = 1.1 + (i % 5) * 0.37;
      const r = 0.25 + (i % 7) * 0.07;
      p.setXYZ(i, l.x + Math.sin(time * s * 2 + i) * r, l.y + 0.1 + Math.sin(time * s * 2.7 + i * 2) * 0.28, l.z - 0.35 + Math.cos(time * s * 2.2 + i) * r);
    }
    p.needsUpdate = true;
  });

  // --- clutter ----------------------------------------------------------------
  const barrel = (x: number, z: number, y = 0) => {
    batch.prism('planks', [x, y, z], 0.33, 0.39, 0.45, 9, '#b98a68');
    batch.prism('planks', [x, y + 0.45, z], 0.39, 0.33, 0.45, 9, '#c79873');
    for (const h of [0.14, 0.7]) batch.prism('iron', [x, y + h, z], 0.385, 0.385, 0.07, 9);
  };
  const crate = (x: number, y: number, z: number, s: number, ry = 0) =>
    batch.box('crate', [x, y + s / 2, z], [s, s, s], { ry, grounded: 0.15 });
  barrel(-11.4, -4.3);
  barrel(-12.1, -4);
  barrel(4.4, -4.5);
  barrel(14.9, -4.2);
  crate(9, 0, -3.9, 0.85, 0.2);
  crate(9.75, 0, -4.2, 0.7, -0.3);
  crate(9.25, 0.85, -3.95, 0.55, 0.5);
  crate(-13.6, 0, -4, 0.9, 0.1);
  crate(-8.7, 0, 3.6, 0.9, 0.35);
  crate(-9.6, 0, 3.2, 0.75, -0.2);
  crate(-9, 0.9, 3.5, 0.6, 0.7);
  barrel(8.9, 3.9);
  barrel(9.6, 3.4);

  // hitching rail and trough
  for (const x of [-9.3, -7.6]) batch.box('planks', [x, 0.5, -3.35], [0.13, 1, 0.13], { tint: '#a78467' });
  batch.box('planks', [-8.45, 0.92, -3.35], [2.1, 0.11, 0.11], { tint: '#b8937a' });
  batch.box('planks', [5.9, 0.3, -3.6], [1.9, 0.55, 0.7], { tint: '#a78467', grounded: 0.2 });
  const water = mesh(
    new THREE.PlaneGeometry(1.7, 0.5),
    new THREE.MeshPhongMaterial({ color: '#2f6f7e', specular: '#ffd9a0', shininess: 60, transparent: true, opacity: 0.92 })
  );
  water.rotation.x = -Math.PI / 2;
  water.position.set(5.9, 0.585, -3.6);
  updaters.push((_, time) => {
    water.position.y = 0.585 + Math.sin(time * 2.1) * 0.006 + Math.sin(time * 40) * shock * 0.012;
  });

  // fences and cactuses frame the shot
  for (const [x0, z0, n] of [[-19, 1, 5], [12.4, 1.2, 5]] as const) {
    for (let i = 0; i < n; i++) {
      batch.box('planks', [x0 + i * 1.5, 0.5, z0], [0.14, 1.05 + random() * 0.15, 0.14], { tint: '#9c7d66', rz: random() * 0.1 - 0.05 });
      if (i < n - 1) for (const y of [0.4, 0.82]) batch.box('planks', [x0 + i * 1.5 + 0.75, y, z0], [1.6, 0.11, 0.07], { tint: '#ab8a70', rz: random() * 0.06 - 0.03 });
    }
  }
  const cactus = (x: number, z: number, s: number) =>
    batch.at(x, 0, z, random() * 3, () => {
      batch.box('cactus', [0, 1.1 * s, 0], [0.42 * s, 2.2 * s, 0.42 * s], { grounded: 0.3 });
      batch.box('cactus', [0.42 * s, 1 * s, 0], [0.5 * s, 0.28 * s, 0.28 * s]);
      batch.box('cactus', [0.6 * s, 1.35 * s, 0], [0.28 * s, 0.9 * s, 0.28 * s]);
      batch.box('cactus', [-0.4 * s, 1.3 * s, 0], [0.45 * s, 0.26 * s, 0.26 * s]);
      batch.box('cactus', [-0.55 * s, 1.55 * s, 0], [0.26 * s, 0.7 * s, 0.26 * s]);
    });
  cactus(-10.7, 2, 1.1);
  cactus(10.9, 2.3, 0.95);
  cactus(-15.5, -2.5, 1.3);
  cactus(17, -4, 1.2);
  cactus(-3, -33, 1.4);

  for (let i = 0; i < 46; i++) {
    const x = (random() - 0.5) * 40;
    const z = random() * 11 - 3.6;
    if (Math.abs(x) < 6 && z > -2 && z < 2.4) continue;
    const s = 0.06 + random() * 0.16;
    batch.prism('rock', [x, -s * 0.2, z], s * 1.3, s * 0.7, s, 5, '#e0d2c6');
  }

  // buttes on the horizon
  for (const [x, z, r, h] of [[-46, -96, 17, 27], [-25, -118, 9, 34], [-78, -84, 20, 19], [44, -104, 19, 30], [70, -88, 14, 22], [23, -130, 8, 24], [96, -80, 22, 15], [-7, -140, 14, 14]]) {
    batch.at(x, 0, z, x, () => {
      batch.prism('rock', [0, -1, 0], r * 1.5, r * 1.02, h * 0.42, 9, '#c98a74', 0.8);
      batch.prism('rock', [0, h * 0.4, 0], r * 0.92, r * 0.84, h * 0.6, 9, '#d99a80', 0.8);
    });
  }

  root.add(batch.build());

  // --- the horse at the rail ----------------------------------------------------
  const horse = new THREE.Group();
  horse.position.set(-8.3, 0, -2.6);
  horse.rotation.y = 2.75;
  root.add(horse);
  const coat = '#8a5236';
  const mane = '#3a2420';
  prop(horse, (b) => {
    b.box('dirt', [0, 1.22, 0], [1.45, 0.62, 0.5], { tint: coat, grounded: 0.25 });
    b.box('planks', [0.05, 1.58, 0], [0.55, 0.12, 0.56], { tint: '#7a2f28' });
    b.box('planks', [0.05, 1.3, 0], [0.4, 0.5, 0.58], { tint: '#a84436' });
    b.box('planks', [-0.16, 1.7, 0], [0.12, 0.18, 0.4], { tint: '#5a2a20' });
    for (const [x, z] of [[0.58, 0.16], [0.58, -0.16], [-0.6, 0.16], [-0.6, -0.16]]) {
      b.box('dirt', [x, 0.52, z], [0.17, 0.95, 0.16], { tint: coat });
      b.box('iron', [x, 0.06, z], [0.2, 0.12, 0.2]);
    }
  });
  const neck = new THREE.Group();
  neck.position.set(0.62, 1.38, 0);
  horse.add(neck);
  prop(neck, (b) => {
    b.box('dirt', [0.2, 0.3, 0], [0.34, 0.86, 0.28], { tint: coat, rz: -0.55 });
    b.box('dirt', [0.02, 0.42, 0], [0.12, 0.8, 0.1], { tint: mane, rz: -0.55 });
    b.box('dirt', [0.62, 0.6, 0], [0.62, 0.27, 0.25], { tint: coat, rz: -0.4 });
    b.box('dirt', [0.88, 0.47, 0], [0.16, 0.22, 0.24], { tint: mane, rz: -0.4 });
    for (const z of [-0.08, 0.08]) b.box('dirt', [0.4, 0.86, z], [0.08, 0.17, 0.06], { tint: coat });
  });
  const tail = new THREE.Group();
  tail.position.set(-0.74, 1.42, 0);
  horse.add(tail);
  prop(tail, (b) => b.box('dirt', [-0.08, -0.38, 0], [0.13, 0.8, 0.13], { tint: mane, rz: -0.15 }));
  updaters.push((_, time) => {
    const graze = Math.max(0, Math.sin(time * 0.31)) ** 3;
    neck.rotation.z = -graze * 0.75 + Math.sin(time * 1.1) * 0.035 + shock * 0.35;
    neck.rotation.y = Math.sin(time * 0.43) * 0.16;
    tail.rotation.x = Math.sin(time * 2.6) * 0.3 * (0.4 + Math.max(0, Math.sin(time * 0.7)));
    tail.rotation.z = -shock * 0.6;
    horse.position.y = Math.abs(Math.sin(time * 12)) * shock * 0.06;
  });

  // --- grass, bending in the wind -------------------------------------------------
  const grassMaterial = new THREE.MeshLambertMaterial({ map: grassTexture(), alphaTest: 0.5, side: THREE.DoubleSide });
  const grassUniforms = { uTime: { value: 0 }, uWind: { value: 0 } };
  grassMaterial.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, grassUniforms);
    shader.vertexShader = `uniform float uTime;uniform float uWind;\n${shader.vertexShader}`.replace(
      '#include <begin_vertex>',
      `vec3 transformed = position;
       float bend = uv.y * (0.03 + uWind * 0.14) * (1.0 + sin(uTime * 3.1 + instanceMatrix[3].x * 0.9 + instanceMatrix[3].z));
       transformed.x += bend;`
    );
  };
  const blades = new THREE.PlaneGeometry(1, 0.75);
  blades.translate(0, 0.36, 0);
  const TUFTS = 90;
  const grass = new THREE.InstancedMesh(blades, grassMaterial, TUFTS * 2);
  grass.receiveShadow = true;
  const place = new THREE.Object3D();
  for (let i = 0; i < TUFTS; i++) {
    let x = 0;
    let z = 0;
    do {
      x = (random() - 0.5) * 42;
      z = random() * 9.5 - 3.5;
    } while (Math.abs(x) < 7.5 && z > -2.8 && z < 3);
    place.position.set(x, 0, z);
    place.scale.setScalar(0.38 + random() * 0.4);
    for (let k = 0; k < 2; k++) {
      place.rotation.y = random() * 0.8 + k * 1.57;
      place.updateMatrix();
      grass.setMatrixAt(i * 2 + k, place.matrix);
    }
  }
  root.add(grass);
  updaters.push((_, time, wind) => {
    grassUniforms.uTime.value = time;
    grassUniforms.uWind.value = wind;
  });

  // --- tumbleweeds ---------------------------------------------------------------
  const weedMaterial = new THREE.MeshLambertMaterial({ map: tumbleweedTexture(), alphaTest: 0.5, side: THREE.DoubleSide });
  const weeds = [0, 1].map((i) => {
    const weed = new THREE.Group();
    for (let k = 0; k < 3; k++) {
      const disc = mesh(new THREE.PlaneGeometry(0.95, 0.95), weedMaterial, weed);
      disc.rotation.set(k === 2 ? Math.PI / 2 : 0, k === 1 ? Math.PI / 2 : 0, 0);
    }
    root.add(weed);
    return { weed, x: i ? 4 : -13, z: i ? -13 : -1.9, speed: i ? 1.2 : 1.7, bounce: i * 2 };
  });
  updaters.push((dt, time, wind) => {
    for (const w of weeds) {
      const v = w.speed * (0.45 + wind * 1.5);
      w.x += v * dt;
      w.bounce += dt * v * 1.7;
      if (w.x > 21) {
        w.x = -21 - Math.random() * 14;
        w.z = Math.random() < 0.5 ? -2 : 3.4 + Math.random();
      }
      w.weed.position.set(w.x, 0.46 + Math.abs(Math.sin(w.bounce)) * 0.3, w.z + Math.sin(time * 0.6) * 0.3);
      w.weed.rotation.z -= dt * v * 2.1;
      w.weed.rotation.y += dt * 0.4;
    }
  });

  // --- vultures ---------------------------------------------------------------------
  const birdMaterial = new THREE.MeshBasicMaterial({ color: '#2a1c22', side: THREE.DoubleSide });
  const birds = [0, 1, 2].map((i) => {
    const bird = new THREE.Group();
    const wings = [-1, 1].map((s) => {
      const geometry = new THREE.PlaneGeometry(1.1, 0.36);
      geometry.rotateX(-Math.PI / 2);
      geometry.translate(s * 0.55, 0, 0);
      const wing = new THREE.Mesh(geometry, birdMaterial);
      bird.add(wing);
      return wing;
    });
    bird.add(new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.16, 0.8), birdMaterial));
    root.add(bird);
    return { bird, wings, phase: i * 2.2, radius: 8 + i * 2.5 };
  });
  updaters.push((_, time) => {
    for (const { bird, wings, phase, radius } of birds) {
      const a = time * 0.17 + phase;
      bird.position.set(-2 + Math.cos(a) * radius, 13 + Math.sin(time * 0.3 + phase) * 1.2 + phase * 0.5, -32 + Math.sin(a) * radius);
      bird.rotation.set(0, -a, 0.22);
      const flap = Math.sin(time * 6 + phase) * 0.5 * Math.max(0, Math.sin(time * 0.5 + phase)) + 0.15;
      wings[0].rotation.z = -flap;
      wings[1].rotation.z = flap;
    }
  });

  const glow = new THREE.Color();
  return {
    root,
    surfaces,
    lampLights,
    tumbleweeds: weeds.map((w) => w.weed),
    setLampGlow(amount, time) {
      const flicker = (phase: number) =>
        0.9 + Math.sin(time * 11 + phase) * 0.05 + Math.sin(time * 23.7 + phase * 3) * 0.05;
      for (const light of lampLights) light.intensity = amount * 15 * flicker(light.userData.phase);
      flameMaterial.color.copy(glow.set('#ffb45e')).multiplyScalar(0.25 + amount * 3.2 * flicker(0));
      surfaces.windowLit.material.emissiveIntensity = amount * 1.35 * (0.95 + flicker(5) * 0.05);
      mothMaterial.opacity = Math.max(0, amount - 0.4);
    },
    update(dt, time, wind) {
      shock *= Math.exp(-dt * 2.4);
      for (const update of updaters) update(dt, time, wind);
    },
    startle() {
      shock = 1;
    },
  };
}
