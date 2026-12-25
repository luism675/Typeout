import * as THREE from 'three';

interface Particle {
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  spin: number;
  age: number;
  life: number;
  size: number;
  growth: number;
  gravity: number;
  drag: number;
}

const MAX_PARTICLES = 420;

/** Dust, smoke, sparks and shells: all of it little cubes that shrink away, in keeping with the voxels. */
export class Effects {
  private readonly cubes: THREE.InstancedMesh;
  private readonly particles: (Particle | null)[] = Array(MAX_PARTICLES).fill(null);
  private cursor = 0;
  private readonly dummy = new THREE.Object3D();
  private readonly flashLight = new THREE.PointLight('#ffc46b', 0, 16, 1.4);
  private readonly flash = new THREE.Group();
  private readonly tracer: THREE.Mesh;
  private flashAge = 1;
  private readonly motes: THREE.Points;
  private readonly tint = new THREE.Color();
  private readonly moteMaterial = new THREE.PointsMaterial({ size: 0.05, transparent: true, opacity: 0.6, color: '#ffe2ae', depthWrite: false });

  constructor(scene: THREE.Scene) {
    this.cubes = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial(), MAX_PARTICLES);
    this.cubes.frustumCulled = false;
    this.cubes.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.dummy.scale.setScalar(0);
    this.dummy.updateMatrix();
    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.cubes.setMatrixAt(i, this.dummy.matrix);
      this.cubes.setColorAt(i, this.tint.set('#ffffff'));
    }
    scene.add(this.cubes);

    const hot = new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 4.2, 1.6) });
    const orange = new THREE.MeshBasicMaterial({ color: new THREE.Color(4.5, 1.5, 0.3) });
    const block = (size: [number, number, number], x: number, y: number, z: number, material: THREE.Material) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
      mesh.position.set(x, y, z);
      this.flash.add(mesh);
    };
    block([0.5, 0.13, 0.13], 0.25, 0, 0, hot);
    block([0.24, 0.3, 0.12], 0.2, 0, 0, hot);
    block([0.24, 0.12, 0.3], 0.2, 0, 0, hot);
    block([0.2, 0.1, 0.1], 0.6, 0.05, 0, orange);
    block([0.12, 0.12, 0.1], 0.36, 0.22, 0, orange);
    block([0.12, 0.12, 0.1], 0.36, -0.22, 0, orange);
    this.flash.visible = false;
    this.tracer = new THREE.Mesh(
      new THREE.BoxGeometry(1, 0.035, 0.035),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 2.3, 1.1), transparent: true, depthWrite: false })
    );
    this.tracer.visible = false;
    scene.add(this.flash, this.tracer, this.flashLight);

    const COUNT = 130;
    const spots = new Float32Array(COUNT * 3);
    for (let i = 0; i < COUNT; i++) spots.set([(Math.random() - 0.5) * 26, Math.random() * 5, Math.random() * 13 - 5], i * 3);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(spots, 3));
    this.motes = new THREE.Points(geometry, this.moteMaterial);
    this.motes.frustumCulled = false;
    scene.add(this.motes);
  }

  emit(at: THREE.Vector3, options: {
    count: number;
    colors: string[];
    speed: number;
    direction?: [number, number, number];
    spread?: number;
    life?: number;
    size?: number;
    growth?: number;
    gravity?: number;
    drag?: number;
  }) {
    const { count, colors, speed, direction = [0, 1, 0], spread = 1, life = 0.8, size = 0.08, growth = 0, gravity = 0, drag = 2 } = options;
    const jitter = () => (Math.random() - 0.5) * 2 * spread;
    for (let k = 0; k < count; k++) {
      const i = this.cursor;
      this.cursor = (this.cursor + 1) % MAX_PARTICLES;
      const power = speed * (0.4 + Math.random() * 0.8);
      this.particles[i] = {
        position: at.clone(),
        velocity: new THREE.Vector3(direction[0] + jitter(), direction[1] + jitter() * 0.7, direction[2] + jitter()).multiplyScalar(power),
        spin: Math.random() * 6,
        age: 0,
        life: life * (0.6 + Math.random() * 0.8),
        size: size * (0.6 + Math.random() * 0.8),
        growth,
        gravity,
        drag,
      };
      this.cubes.setColorAt(i, this.tint.set(colors[Math.floor(Math.random() * colors.length)]));
    }
    if (this.cubes.instanceColor) this.cubes.instanceColor.needsUpdate = true;
  }

  dust(at: THREE.Vector3, count = 5, speed = 0.7) {
    this.emit(at, { count, speed, colors: ['#d9b184', '#c99b6a', '#b98a5c'], direction: [0, 0.7, 0], life: 0.75, size: 0.1, growth: 0.5, drag: 2.6 });
  }

  smoke(at: THREE.Vector3) {
    this.emit(at, { count: 1, speed: 0.55, colors: ['#8d858c', '#a39a9c', '#777077'], direction: [0.35, 1, 0], spread: 0.18, life: 3.6, size: 0.26, growth: 0.9, drag: 0.15 });
  }

  gunshot(from: THREE.Vector3, to: THREE.Vector3) {
    const direction = to.clone().sub(from);
    const distance = direction.length();
    direction.normalize();
    const heading: [number, number, number] = [direction.x, direction.y, direction.z];
    this.flashAge = 0;
    this.flash.position.copy(from);
    this.flash.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), direction);
    this.flashLight.position.copy(from).add(new THREE.Vector3(0, 0.15, 0.5));
    this.tracer.position.copy(from).lerp(to, 0.5);
    this.tracer.quaternion.copy(this.flash.quaternion);
    this.tracer.scale.set(distance, 1, 1);
    this.emit(from, { count: 9, speed: 5, colors: ['#fff2b0', '#ffb03a', '#ff7a1c'], direction: heading, spread: 0.35, life: 0.22, size: 0.05, drag: 5 });
    this.emit(from, { count: 12, speed: 1.6, colors: ['#e9e2da', '#cfc6be', '#b7aea8'], direction: heading, spread: 0.45, life: 1.2, size: 0.1, growth: 1.6, drag: 3 });
    // the spent case, flicked up and back
    this.emit(from.clone().addScaledVector(direction, -0.45), {
      count: 1, speed: 2.8, colors: ['#e8b84a'], direction: [-direction.x * 0.4, 1.3, 0.6], spread: 0.15, life: 1.5, size: 0.075, gravity: 9, drag: 0.2,
    });
    this.emit(to, { count: 12, speed: 2.2, colors: ['#d9b184', '#a8482f', '#7c2f24', '#c99b6a'], direction: [direction.x * 0.7, 0.6, 0.2], spread: 0.8, life: 0.6, size: 0.075, gravity: 6, drag: 1.5 });
  }

  update(dt: number, time: number, wind: number, daylight: number) {
    this.flashAge += dt;
    const alive = this.flashAge < 0.07;
    this.flash.visible = alive;
    if (alive) this.flash.scale.setScalar(1.25 - this.flashAge * 6);
    this.flashLight.intensity = 60 * Math.max(0, 1 - this.flashAge / 0.13);
    const streak = Math.max(0, 1 - this.flashAge / 0.11);
    this.tracer.visible = streak > 0;
    (this.tracer.material as THREE.MeshBasicMaterial).opacity = streak * 0.8;

    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.particles[i];
      if (!p) continue;
      p.age += dt;
      if (p.age >= p.life) {
        this.particles[i] = null;
        this.dummy.scale.setScalar(0);
      } else {
        p.velocity.multiplyScalar(Math.exp(-p.drag * dt));
        p.velocity.y -= p.gravity * dt;
        if (!p.gravity) p.velocity.x += wind * dt * 0.7;
        p.position.addScaledVector(p.velocity, dt);
        if (p.position.y < 0.04) {
          p.position.y = 0.04;
          p.velocity.y = Math.abs(p.velocity.y) * 0.35;
        }
        const t = p.age / p.life;
        this.dummy.position.copy(p.position);
        this.dummy.rotation.set(p.spin + time, p.spin * 2 + time * 0.7, 0);
        this.dummy.scale.setScalar(p.size * (1 + p.growth * t) * Math.min(1, (1 - t) * 2.2));
      }
      this.dummy.updateMatrix();
      this.cubes.setMatrixAt(i, this.dummy.matrix);
    }
    this.cubes.instanceMatrix.needsUpdate = true;

    const spots = this.motes.geometry.attributes.position;
    for (let i = 0; i < spots.count; i++) {
      let x = spots.getX(i) + dt * (0.12 + wind * 0.9) * (0.6 + (i % 5) * 0.2);
      if (x > 13) x = -13;
      spots.setX(i, x);
      spots.setY(i, 0.2 + (((spots.getY(i) + Math.sin(time * 0.7 + i) * dt * 0.12) % 5) + 5) % 5);
    }
    spots.needsUpdate = true;
    this.moteMaterial.opacity = 0.18 + daylight * 0.45;
  }
}
