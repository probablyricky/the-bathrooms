import * as THREE from 'three';
import { psxBasic, psxLambert } from '../render/psxMaterial';

function part(geometry: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number): THREE.Mesh {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  return m;
}

/** Low-poly toilet. Faces -Z (the bowl opening points toward -Z). */
export function buildToilet(): THREE.Group {
  const g = new THREE.Group();
  const porcelain = psxLambert({ color: 0xeef2f2 });
  const seatMat = psxLambert({ color: 0xdcdcd0 });
  const water = psxBasic({ color: 0x5a7f8c });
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

  // A faint beam of "holy" light so the goal reads from a distance.
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.5, 0.9, 3, 8, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xbfe6ff,
      transparent: true,
      opacity: 0.12,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  beam.position.set(0, 1.5, -0.1);
  g.add(beam);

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
