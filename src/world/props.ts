import * as THREE from 'three';
import { psxBasic, psxLambert } from '../render/psxMaterial';

function part(geometry: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number): THREE.Mesh {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  return m;
}

export interface ToiletColors {
  porcelain: number;
  seat: number;
  water: number;
}

const WHITE_TOILET: ToiletColors = { porcelain: 0xeef2f2, seat: 0xdcdcd0, water: 0x5a7f8c };

/** Low-poly toilet. Faces -Z (the bowl opening points toward -Z). */
export function buildToilet(colors: ToiletColors = WHITE_TOILET): THREE.Group {
  const g = new THREE.Group();
  const porcelain = psxLambert({ color: colors.porcelain });
  const seatMat = psxLambert({ color: colors.seat });
  const water = psxBasic({ color: colors.water });
  const chrome = psxLambert({ color: 0x9aa4a8 });

  g.add(part(new THREE.CylinderGeometry(0.15, 0.2, 0.36, 7), porcelain, 0, 0.18, -0.05));

  const bowl = part(new THREE.CylinderGeometry(0.25, 0.17, 0.2, 8), porcelain, 0, 0.44, -0.12);
  bowl.scale.set(1, 1, 1.3);
  g.add(bowl);

  const seat = part(new THREE.TorusGeometry(0.2, 0.04, 4, 10), seatMat, 0, 0.55, -0.12);
  seat.rotation.x = Math.PI / 2;
  seat.scale.set(1, 1.3, 1);
  g.add(seat);

  const pool = part(new THREE.CircleGeometry(0.17, 8), water, 0, 0.5, -0.12);
  pool.rotation.x = -Math.PI / 2;
  pool.scale.set(1, 1.3, 1);
  g.add(pool);

  g.add(part(new THREE.BoxGeometry(0.5, 0.42, 0.2), porcelain, 0, 0.78, 0.22));
  g.add(part(new THREE.BoxGeometry(0.54, 0.05, 0.24), porcelain, 0, 1.0, 0.22));
  const lid = part(new THREE.BoxGeometry(0.42, 0.52, 0.03), seatMat, 0, 0.82, 0.1);
  lid.rotation.x = -0.12;
  g.add(lid);
  g.add(part(new THREE.BoxGeometry(0.1, 0.03, 0.03), chrome, -0.2, 0.92, 0.1));
  return g;
}

/** A faint beam of "holy" light so a goal reads from a distance. */
export function buildHolyBeam(color: number): THREE.Mesh {
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.5, 0.9, 3, 8, 1, true),
    new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.12,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  beam.position.set(0, 1.5, -0.1);
  return beam;
}

/** Squat toilet: a porcelain pan set into the floor. Faces -Z. */
export function buildSquatToilet(): THREE.Group {
  const g = new THREE.Group();
  const porcelain = psxLambert({ color: 0xe8ecec });
  g.add(part(new THREE.BoxGeometry(0.6, 0.06, 0.9), porcelain, 0, 0.03, -0.1));
  const hole = part(new THREE.CircleGeometry(0.16, 8), psxBasic({ color: 0x2a2418 }), 0, 0.065, 0);
  hole.rotation.x = -Math.PI / 2;
  hole.scale.set(1, 1.6, 1);
  g.add(hole);
  for (const x of [-0.2, 0.2]) g.add(part(new THREE.BoxGeometry(0.14, 0.03, 0.3), psxLambert({ color: 0xc8cccc }), x, 0.075, -0.35));
  g.add(part(new THREE.BoxGeometry(0.3, 0.4, 0.14), porcelain, 0, 1.6, 0.35));
  g.add(part(new THREE.CylinderGeometry(0.02, 0.02, 1.4, 5), psxLambert({ color: 0x9aa4a8 }), 0.12, 0.7, 0.38));
  return g;
}

/** Blue portable toilet booth with its door facing -Z. */
export function buildPortaPotty(): THREE.Group {
  const g = new THREE.Group();
  const shell = psxLambert({ color: 0x2a5ab0 });
  g.add(part(new THREE.BoxGeometry(1.0, 2.2, 0.9), shell, 0, 1.1, 0));
  g.add(part(new THREE.BoxGeometry(1.06, 0.12, 0.96), psxLambert({ color: 0xe8e8e0 }), 0, 2.26, 0));
  g.add(part(new THREE.BoxGeometry(0.8, 1.9, 0.04), psxLambert({ color: 0x3a6ac8 }), 0, 1.0, -0.46));
  g.add(part(new THREE.BoxGeometry(0.2, 0.08, 0.03), psxBasic({ color: 0xc02020 }), 0.25, 1.1, -0.49));
  g.add(part(new THREE.BoxGeometry(0.1, 0.24, 0.06), psxLambert({ color: 0x1a1a1a }), -0.3, 1.0, -0.49));
  return g;
}

/** Stainless steel urinal trough along the wall. Faces -Z. */
export function buildUrinalTrough(): THREE.Group {
  const g = new THREE.Group();
  const steel = psxLambert({ color: 0xa8b0b4 });
  g.add(part(new THREE.BoxGeometry(2.2, 0.28, 0.4), steel, 0, 0.62, 0.25));
  const piss = part(new THREE.PlaneGeometry(2.1, 0.3), psxBasic({ color: 0xd8c040 }), 0, 0.72, 0.25);
  piss.rotation.x = -Math.PI / 2;
  g.add(piss);
  g.add(part(new THREE.BoxGeometry(2.2, 0.9, 0.04), steel, 0, 1.2, 0.44));
  const pipe = part(new THREE.CylinderGeometry(0.02, 0.02, 2.2, 5), psxLambert({ color: 0x8a9498 }), 0, 1.6, 0.4);
  pipe.rotation.z = Math.PI / 2;
  g.add(pipe);
  return g;
}

/** A janitor's mop bucket. For the truly desperate. */
export function buildBucket(): THREE.Group {
  const g = new THREE.Group();
  g.add(part(new THREE.CylinderGeometry(0.3, 0.26, 0.5, 8), psxLambert({ color: 0xd8b020 }), 0, 0.25, 0));
  const slop = part(new THREE.CircleGeometry(0.27, 8), psxBasic({ color: 0x6a5020 }), 0, 0.46, 0);
  slop.rotation.x = -Math.PI / 2;
  g.add(slop);
  g.add(part(new THREE.BoxGeometry(0.3, 0.2, 0.2), psxLambert({ color: 0x2a2a2a }), 0, 0.6, 0.22));
  const mop = part(new THREE.CylinderGeometry(0.02, 0.02, 1.4, 5), psxLambert({ color: 0x8a6a40 }), 0.1, 0.9, 0.1);
  mop.rotation.z = 0.25;
  g.add(mop);
  return g;
}

/** Golden idol of Urinos on a pedestal. Faces -Z. */
export function buildIdol(): THREE.Group {
  const g = new THREE.Group();
  const gold = psxLambert({ color: 0xe8b830 });
  g.add(part(new THREE.BoxGeometry(0.8, 0.8, 0.8), psxLambert({ color: 0xd8d0b0 }), 0, 0.4, 0));
  g.add(part(new THREE.BoxGeometry(0.56, 0.6, 0.44), gold, 0, 1.1, 0));
  g.add(part(new THREE.BoxGeometry(0.3, 0.3, 0.3), gold, 0, 1.56, 0));
  for (const x of [-0.1, 0, 0.1]) g.add(part(new THREE.BoxGeometry(0.06, 0.12, 0.06), gold, x, 1.77, 0));
  for (const x of [-0.07, 0.07]) g.add(part(new THREE.BoxGeometry(0.05, 0.05, 0.02), psxBasic({ color: 0xfff080 }), x, 1.6, -0.16));
  g.add(part(new THREE.BoxGeometry(0.24, 0.12, 0.2), gold, 0, 0.86, -0.3));
  return g;
}

/** Wall-mounted toilet paper roll, purely decorative. */
export function buildPaperRoll(): THREE.Group {
  const g = new THREE.Group();
  const roll = part(new THREE.CylinderGeometry(0.06, 0.06, 0.12, 6), psxLambert({ color: 0xf4f4ec }), 0, 0, 0);
  roll.rotation.z = Math.PI / 2;
  g.add(roll);
  g.add(part(new THREE.BoxGeometry(0.16, 0.02, 0.08), psxLambert({ color: 0x9aa4a8 }), 0, 0.07, 0.02));
  return g;
}
