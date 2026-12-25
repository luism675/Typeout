import * as THREE from 'three';
import type { Surface, SurfaceName } from './pixelTextures';

export interface BoxOptions {
  tint?: string;
  rx?: number;
  ry?: number;
  rz?: number;
  /** Darkens the foot of the box, standing in for the light that corners lose. */
  grounded?: number;
}

const FACES = [
  { n: [0, 0, 1], u: [1, 0, 0], v: [0, 1, 0] },
  { n: [0, 0, -1], u: [-1, 0, 0], v: [0, 1, 0] },
  { n: [1, 0, 0], u: [0, 0, -1], v: [0, 1, 0] },
  { n: [-1, 0, 0], u: [0, 0, 1], v: [0, 1, 0] },
  { n: [0, 1, 0], u: [1, 0, 0], v: [0, 0, -1] },
  { n: [0, -1, 0], u: [1, 0, 0], v: [0, 0, 1] },
];
const CORNERS = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]];

/** Collects boxes and merges them per surface, so a whole town costs about a dozen draw calls. */
export class MeshBatch {
  private readonly buffers = new Map<SurfaceName, { p: number[]; n: number[]; uv: number[]; c: number[] }>();
  private frame = new THREE.Matrix4();
  private count = 0;

  constructor(private readonly surfaces: Record<SurfaceName, Surface>) {}

  /** Everything `draw` adds is placed relative to this point and heading. */
  at(x: number, y: number, z: number, heading: number, draw: () => void) {
    const outer = this.frame;
    this.frame = outer.clone().multiply(new THREE.Matrix4().makeRotationY(heading).setPosition(x, y, z));
    draw();
    this.frame = outer;
  }

  box(name: SurfaceName, center: [number, number, number], size: [number, number, number], options: BoxOptions = {}) {
    const { tint = '#ffffff', rx = 0, ry = 0, rz = 0, grounded = 0 } = options;
    const buffer = this.buffers.get(name) ?? { p: [], n: [], uv: [], c: [] };
    this.buffers.set(name, buffer);
    const meters = this.surfaces[name].meters;
    const matrix = this.frame
      .clone()
      .multiply(
        new THREE.Matrix4().compose(
          new THREE.Vector3(...center),
          new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
          new THREE.Vector3(1, 1, 1)
        )
      );
    const color = new THREE.Color(tint);
    const half = size.map((s) => s / 2);
    const offset = (this.count++ * 0.3125) % 4;
    const v3 = new THREE.Vector3();
    for (const { n, u, v } of FACES) {
      const du = Math.abs(u[0] * half[0] + u[1] * half[1] + u[2] * half[2]);
      const dv = Math.abs(v[0] * half[0] + v[1] * half[1] + v[2] * half[2]);
      const dn = Math.abs(n[0] * half[0] + n[1] * half[1] + n[2] * half[2]);
      const normal = v3.set(n[0], n[1], n[2]).transformDirection(matrix).toArray();
      for (const [cu, cv] of CORNERS) {
        v3.set(
          n[0] * dn + u[0] * cu * du + v[0] * cv * dv,
          n[1] * dn + u[1] * cu * du + v[1] * cv * dv,
          n[2] * dn + u[2] * cu * du + v[2] * cv * dv
        );
        const shade = 1 - grounded * (v3.y < 0 ? 1 : 0);
        v3.applyMatrix4(matrix);
        buffer.p.push(v3.x, v3.y, v3.z);
        buffer.n.push(...normal);
        if (meters) buffer.uv.push((cu * du + half[0]) / meters + offset, (cv * dv + half[1]) / meters);
        else buffer.uv.push((cu + 1) / 2, (cv + 1) / 2);
        buffer.c.push(color.r * shade, color.g * shade, color.b * shade);
      }
    }
  }

  /** Tapered prism, for rocks and buttes. */
  prism(name: SurfaceName, center: [number, number, number], bottom: number, top: number, height: number, sides: number, tint = '#ffffff', squash = 1) {
    const source = new THREE.CylinderGeometry(top, bottom, height, sides, 1).toNonIndexed();
    source.computeVertexNormals();
    source.scale(1, 1, squash);
    source.translate(center[0], center[1] + height / 2, center[2]);
    source.applyMatrix4(this.frame);
    const buffer = this.buffers.get(name) ?? { p: [], n: [], uv: [], c: [] };
    this.buffers.set(name, buffer);
    const meters = this.surfaces[name].meters ?? 1;
    const color = new THREE.Color(tint);
    const uv = source.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      buffer.uv.push((uv.getX(i) * bottom * 6.28) / meters, (uv.getY(i) * height) / meters);
      buffer.c.push(color.r, color.g, color.b);
    }
    buffer.p.push(...source.attributes.position.array);
    buffer.n.push(...source.attributes.normal.array);
    source.dispose();
  }

  build() {
    const group = new THREE.Group();
    for (const [name, { p, n, uv, c }] of this.buffers) {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
      geometry.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
      geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      geometry.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
      const mesh = new THREE.Mesh(geometry, this.surfaces[name].material);
      mesh.castShadow = mesh.receiveShadow = true;
      group.add(mesh);
    }
    return group;
  }
}
