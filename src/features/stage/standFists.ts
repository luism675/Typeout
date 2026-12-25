import * as THREE from 'three';
import { VOXEL } from './voxelCowboy';

const FISTS = 14;
/** One punch, out and back, in seconds. */
const PUNCH = 0.2;

const noise = (n: number) => {
  const value = Math.sin(n * 12.9898) * 43758.5453;
  return value - Math.floor(value);
};

/** A box of voxel units from x0 to x1, with one colour throughout. */
function box(x0: number, x1: number, thickness: number, hex: string) {
  const geometry = new THREE.BoxGeometry((x1 - x0) * VOXEL, thickness * VOXEL, thickness * VOXEL).toNonIndexed();
  geometry.translate(((x0 + x1) / 2) * VOXEL, 0, 0);
  const color = new THREE.Color(hex);
  const { count } = geometry.attributes.position;
  return { position: [...geometry.attributes.position.array], normal: [...geometry.attributes.normal.array], color: Array.from({ length: count }, () => color.toArray()).flat() };
}

/** The rush of a Stand: so many punches at once that it seems to have a dozen arms. */
export class StandFists {
  readonly mesh: THREE.InstancedMesh<THREE.BufferGeometry, THREE.MeshLambertMaterial>;
  private readonly dummy = new THREE.Object3D();

  constructor() {
    const material = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#ffc531', emissiveIntensity: 0.06 });
    this.mesh = new THREE.InstancedMesh(this.sew('#2f62d8'), material, FISTS);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
  }

  /** The arms of another Stand. */
  dress(sleeve: string, glow: string) {
    this.mesh.geometry.dispose();
    this.mesh.geometry = this.sew(sleeve);
    this.mesh.material.emissive.set(glow);
  }

  private sew(sleeve: string) {
    // sleeve, cuff, fist and knuckles, with the knuckles at the origin
    const parts = [box(-8, -3, 1.4, sleeve), box(-3.4, -2.6, 2, '#ffe27a'), box(-2.6, 0, 2.4, '#f2a56b'), box(-0.4, 0.3, 1.8, '#ffd9a8')];
    const geometry = new THREE.BufferGeometry();
    for (const name of ['position', 'normal', 'color'] as const) {
      geometry.setAttribute(name, new THREE.Float32BufferAttribute(parts.flatMap((part) => part[name]), 3));
    }
    return geometry;
  }

  update(time: number, stand: THREE.Vector3, target: THREE.Vector3) {
    for (let i = 0; i < FISTS; i++) {
      const beat = time / PUNCH + i / FISTS;
      const punch = Math.floor(beat);
      const phase = beat - punch;
      // out in a flash, back a little slower
      const reach = phase < 0.4 ? phase / 0.4 : 1 - (phase - 0.4) / 0.6;
      const height = 0.85 + noise(punch * 7.1 + i) * 1.25;
      const depth = 0.35 + noise(punch * 3.7 + i * 5.3) * 0.6;
      const from = stand.x + 1;
      this.dummy.position.set(from + (target.x - 0.25 - from) * reach, height, depth);
      this.dummy.rotation.set(0, 0, (noise(punch + i * 2.9) - 0.5) * 0.5);
      this.dummy.scale.setScalar(1 + noise(i * 9.7) * 0.35);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
