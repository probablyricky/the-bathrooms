import * as THREE from 'three';
import { psxBasic } from '../render/psxMaterial';

interface Puff {
  mesh: THREE.Mesh;
  material: THREE.MeshBasicMaterial;
  velocity: THREE.Vector3;
  age: number;
  life: number;
  spin: number;
}

const PUFF_GEOMETRY = new THREE.IcosahedronGeometry(0.2, 0);
const PUFF_OPACITY = 0.45;

/** Low-poly green puffs left behind by a fart boost. */
export class FartClouds {
  readonly group = new THREE.Group();
  private puffs: Puff[] = [];

  /** @param yaw facing of the farter; puffs trail out behind it. */
  emit(origin: THREE.Vector3, yaw: number, count: number): void {
    const bx = Math.sin(yaw);
    const bz = Math.cos(yaw);
    for (let i = 0; i < count; i++) {
      const material = psxBasic({
        color: new THREE.Color().setHSL(0.24 + Math.random() * 0.05, 0.85, 0.35 + Math.random() * 0.1),
        transparent: true,
        opacity: PUFF_OPACITY,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(PUFF_GEOMETRY, material);
      mesh.position.set(
        origin.x + bx * 0.3 + (Math.random() - 0.5) * 0.25,
        0.75 + Math.random() * 0.2,
        origin.z + bz * 0.3 + (Math.random() - 0.5) * 0.25,
      );
      mesh.rotation.set(Math.random() * 3, Math.random() * 3, 0);
      this.group.add(mesh);
      this.puffs.push({
        mesh,
        material,
        velocity: new THREE.Vector3(
          bx * (0.8 + Math.random()) + (Math.random() - 0.5) * 0.6,
          0.15 + Math.random() * 0.3,
          bz * (0.8 + Math.random()) + (Math.random() - 0.5) * 0.6,
        ),
        age: 0,
        life: 1.6 + Math.random() * 1.2,
        spin: (Math.random() - 0.5) * 2,
      });
    }
  }

  update(dt: number): void {
    const drag = Math.exp(-2.5 * dt);
    this.puffs = this.puffs.filter((p) => {
      p.age += dt;
      const t = p.age / p.life;
      if (t >= 1) {
        this.remove(p);
        return false;
      }
      p.velocity.multiplyScalar(drag);
      p.mesh.position.addScaledVector(p.velocity, dt);
      p.mesh.rotation.y += p.spin * dt;
      p.mesh.scale.setScalar(0.6 + t * 2.6);
      p.material.opacity = PUFF_OPACITY * (1 - t);
      return true;
    });
  }

  clear(): void {
    for (const p of this.puffs) this.remove(p);
    this.puffs = [];
  }

  private remove(p: Puff): void {
    p.mesh.removeFromParent();
    p.material.dispose();
  }
}
