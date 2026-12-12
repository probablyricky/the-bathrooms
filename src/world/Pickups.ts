import * as THREE from 'three';
import { glow } from '../entities/models';
import { ITEM_LIST, type ItemDef } from '../rpg/items';
import type { Rng } from '../utils/rng';
import type { Level } from './Level';

interface Pickup {
  def: ItemDef;
  object: THREE.Group;
  phase: number;
}

const COLLECT_RADIUS = 0.9;

/** Items lying around the level, preferring dead ends (risk vs. reward). */
export class Pickups {
  readonly group = new THREE.Group();
  private items: Pickup[] = [];
  private sparkleGeometry = new THREE.OctahedronGeometry(0.06, 0);
  private sparkle = glow(0xfff2a0);

  constructor(level: Level, count: number, rng: Rng) {
    const { grid } = level;
    const candidates = grid.floorCells().filter((c) => {
      const i = grid.idx(c.cx, c.cy);
      return level.spawnField[i] >= 3 && !level.isToiletCell(c.cx, c.cy);
    });
    const deadEnds = candidates.filter((c) => grid.openNeighbors(c.cx, c.cy).length === 1);
    const others = candidates.filter((c) => grid.openNeighbors(c.cx, c.cy).length !== 1);
    const totalWeight = ITEM_LIST.reduce((sum, d) => sum + d.weight, 0);

    for (let n = 0; n < count; n++) {
      const pool = deadEnds.length > 0 && rng.chance(0.65) ? deadEnds : others.length > 0 ? others : deadEnds;
      if (pool.length === 0) break;
      const cell = pool.splice(Math.floor(rng.next() * pool.length), 1)[0];

      let roll = rng.next() * totalWeight;
      const def = ITEM_LIST.find((d) => (roll -= d.weight) < 0) ?? ITEM_LIST[0];
      const x = grid.centerX(cell.cx) + rng.range(-0.5, 0.5);
      const z = grid.centerZ(cell.cy) + rng.range(-0.5, 0.5);
      this.add(def, x, z, rng.range(0, Math.PI * 2));
    }
  }

  private add(def: ItemDef, x: number, z: number, phase = 0): void {
    const object = new THREE.Group();
    const model = def.build();
    model.position.y = 0.1;
    model.scale.setScalar(1.5);
    const star = new THREE.Mesh(this.sparkleGeometry, this.sparkle);
    star.position.y = 0.75;
    object.add(model, star);
    object.position.set(x, 0, z);
    this.group.add(object);
    this.items.push({ def, object, phase });
  }

  update(time: number): void {
    for (const p of this.items) {
      p.object.rotation.y = time * 1.5 + p.phase;
      p.object.children[0].position.y = 0.1 + Math.sin(time * 2.5 + p.phase) * 0.06;
    }
  }

  /** Removes and returns every pickup within reach of `position`. */
  collect(position: THREE.Vector3): ItemDef[] {
    const got: ItemDef[] = [];
    this.items = this.items.filter((p) => {
      if (Math.hypot(p.object.position.x - position.x, p.object.position.z - position.z) > COLLECT_RADIUS) return true;
      got.push(p.def);
      p.object.removeFromParent();
      p.object.traverse((o) => {
        if (o instanceof THREE.Mesh && o.geometry !== this.sparkleGeometry) {
          o.geometry.dispose();
          if (!Array.isArray(o.material)) o.material.dispose();
        }
      });
      return false;
    });
    return got;
  }
}
