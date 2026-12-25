import * as THREE from 'three';
import { VOXEL } from './voxelCowboy';

const FLAMES = 260;

/** A fighting spirit burning around someone: square flames on the sprites' own pixel grid, seen flat like a drawing. */
export class Aura {
  readonly mesh: THREE.InstancedMesh;
  private readonly seeds = Array.from({ length: FLAMES }, () => [Math.random(), Math.random(), Math.random()]);
  private readonly dummy = new THREE.Object3D();
  private readonly right = new THREE.Vector3();
  private readonly up = new THREE.Vector3();
  private readonly back = new THREE.Vector3();

  constructor(core: string, edge: string) {
    this.mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 0.2), new THREE.MeshBasicMaterial({ fog: false }), FLAMES);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.paint(core, edge);
  }

  paint(core: string, edge: string) {
    const [from, to, mixed] = [new THREE.Color(core), new THREE.Color(edge), new THREE.Color()];
    this.seeds.forEach(([side, , size], i) => {
      const outer = Math.abs(side * 2 - 1);
      this.mesh.setColorAt(i, mixed.copy(from).lerp(to, Math.min(1, outer * 0.8 + size * 0.35)).multiplyScalar(1.25));
    });
    this.mesh.instanceColor!.needsUpdate = true;
  }

  /** `feet` is where the bearer stands, `scale` 1 wraps a cowboy and `behind` is how far past them it burns. */
  update(time: number, feet: THREE.Vector3, camera: THREE.Camera, scale: number, behind: number) {
    camera.matrixWorld.extractBasis(this.right, this.up, this.back);
    this.seeds.forEach(([side, phase, size], i) => {
      const across = side * 2 - 1;
      const age = (phase + time * (0.9 + size * 0.7)) % 1;
      const x = across * (0.85 - age * 0.35) + Math.sin(time * 7 + phase * 20) * 0.07;
      // the flames start along the whole body and reach highest over the head
      const y = size * 1.35 + age * (1.35 - Math.abs(across) * 0.8);
      const snap = (v: number) => Math.round((v * scale) / VOXEL) * VOXEL;
      this.dummy.position.copy(feet)
        .addScaledVector(this.right, snap(x))
        .addScaledVector(this.up, snap(y))
        .addScaledVector(this.back, -behind - phase * 0.25);
      this.dummy.quaternion.copy(camera.quaternion);
      this.dummy.scale.setScalar(Math.max(1, Math.round((1 - age) * (1.3 + size * 1.7) * scale)) * VOXEL);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
