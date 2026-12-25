import * as THREE from 'three';
import type { WeaponId } from '@/features/loadout/weapons';
import { createWeapon } from './voxelModels';

const FLIGHT_SECONDS = 0.24;

interface Projectile {
  model: THREE.Group;
  from: THREE.Vector3;
  to: THREE.Vector3;
  age: number;
  spin: number;
  arc: number;
  onLand: (at: THREE.Vector3) => void;
}

/** Whatever is thrown rather than fired, on its way across the street. */
export class Projectiles {
  private flying: Projectile[] = [];

  constructor(private readonly scene: THREE.Scene) {}

  launch(weapon: WeaponId, from: THREE.Vector3, to: THREE.Vector3, onLand: (at: THREE.Vector3) => void) {
    const model = createWeapon(weapon);
    const heavy = weapon === 'dynamite';
    model.position.copy(from);
    this.scene.add(model);
    this.flying.push({ model, from, to, age: 0, spin: heavy ? -14 : -34, arc: heavy ? 1.1 : 0.12, onLand });
  }

  clear() {
    for (const { model } of this.flying) model.removeFromParent();
    this.flying = [];
  }

  update(dt: number) {
    const landed: Projectile[] = [];
    this.flying = this.flying.filter((item) => {
      item.age += dt;
      const progress = Math.min(1, item.age / FLIGHT_SECONDS);
      item.model.position.lerpVectors(item.from, item.to, progress);
      item.model.position.y += Math.sin(progress * Math.PI) * item.arc;
      item.model.rotation.z = item.age * item.spin;
      if (progress < 1) return true;
      landed.push(item);
      return false;
    });
    for (const { model, to, onLand } of landed) {
      model.removeFromParent();
      onLand(to);
    }
  }
}
