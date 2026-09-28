import * as THREE from 'three';
import { psxBasic, psxLambert } from '../render/psxMaterial';

/** Box mesh whose geometry is offset so the parent group acts as a joint pivot. */
export function box(
  w: number,
  h: number,
  d: number,
  material: THREE.Material,
  offset: [number, number, number] = [0, 0, 0],
): THREE.Mesh {
  const g = new THREE.BoxGeometry(w, h, d);
  g.translate(offset[0], offset[1], offset[2]);
  return new THREE.Mesh(g, material);
}

export function joint(x: number, y: number, z: number, ...children: THREE.Object3D[]): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.add(...children);
  return g;
}

/** Emissive-looking parts that ignore fog so eyes stay visible in the haze. */
export function glow(color: number): THREE.MeshBasicMaterial {
  return psxBasic({ color, fog: false });
}

export interface HumanoidRig {
  root: THREE.Group;
  body: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  legL: THREE.Group;
  legR: THREE.Group;
}

/** The player: an office worker who really needs to go. Faces -Z. */
export function buildPlayerModel(): HumanoidRig {
  const shirt = psxLambert({ color: 0x4a78b0 });
  const pants = psxLambert({ color: 0x2a3148 });
  const skin = psxLambert({ color: 0xe0b48c });
  const hair = psxLambert({ color: 0x3a2616 });
  const shoes = psxLambert({ color: 0x1c1c1c });
  const tie = psxLambert({ color: 0x8a1f1f });

  const legL = joint(-0.11, 0.86, 0, box(0.16, 0.8, 0.18, pants, [0, -0.4, 0]), box(0.17, 0.08, 0.28, shoes, [0, -0.82, -0.04]));
  const legR = joint(0.11, 0.86, 0, box(0.16, 0.8, 0.18, pants, [0, -0.4, 0]), box(0.17, 0.08, 0.28, shoes, [0, -0.82, -0.04]));

  const head = joint(
    0,
    0.62,
    0,
    box(0.25, 0.28, 0.26, skin, [0, 0.16, 0]),
    box(0.27, 0.1, 0.28, hair, [0, 0.31, 0.01]),
    box(0.27, 0.2, 0.06, hair, [0, 0.2, 0.12]),
  );
  const armL = joint(-0.29, 0.56, 0, box(0.12, 0.6, 0.14, shirt, [0, -0.28, 0]), box(0.1, 0.1, 0.1, skin, [0, -0.62, 0]));
  const armR = joint(0.29, 0.56, 0, box(0.12, 0.6, 0.14, shirt, [0, -0.28, 0]), box(0.1, 0.1, 0.1, skin, [0, -0.62, 0]));
  const torso = joint(0, 0.86, 0, box(0.46, 0.62, 0.25, shirt, [0, 0.31, 0]), box(0.07, 0.36, 0.02, tie, [0, 0.36, -0.13]), head, armL, armR);

  const body = joint(0, 0, 0, torso, legL, legR);
  const root = joint(0, 0, 0, body);
  return { root, body, torso, head, armL, armR, legL, legR };
}

/** Tall, too-thin silhouette with a glowing grin. Faces -Z. */
export function buildSmilerModel(): HumanoidRig {
  const black = psxLambert({ color: 0x080706 });
  const white = glow(0xf4f1e0);

  const legL = joint(-0.1, 1.15, 0, box(0.09, 1.15, 0.1, black, [0, -0.57, 0]));
  const legR = joint(0.1, 1.15, 0, box(0.09, 1.15, 0.1, black, [0, -0.57, 0]));

  const skull = new THREE.Mesh(new THREE.IcosahedronGeometry(0.24, 0), black);
  skull.position.y = 0.25;
  skull.scale.set(1, 1.25, 0.9);
  const eyeL = box(0.07, 0.04, 0.02, white, [-0.08, 0.34, -0.22]);
  const eyeR = box(0.07, 0.04, 0.02, white, [0.08, 0.34, -0.22]);
  const grin: THREE.Object3D[] = [];
  for (let i = -3; i <= 3; i++) {
    const tooth = box(0.035, 0.05, 0.02, white, [i * 0.042, 0.16 + Math.abs(i) * 0.018, -0.22]);
    grin.push(tooth);
  }
  const head = joint(0, 0.92, 0, skull, eyeL, eyeR, ...grin);
  const armL = joint(-0.22, 0.85, 0, box(0.07, 1.3, 0.08, black, [0, -0.65, 0]));
  const armR = joint(0.22, 0.85, 0, box(0.07, 1.3, 0.08, black, [0, -0.65, 0]));
  const torso = joint(0, 1.15, 0, box(0.36, 0.95, 0.2, black, [0, 0.45, 0]), head, armL, armR);

  const body = joint(0, 0, 0, torso, legL, legR);
  const root = joint(0, 0, 0, body);
  return { root, body, torso, head, armL, armR, legL, legR };
}

export interface QuadrupedRig {
  root: THREE.Group;
  body: THREE.Group;
  head: THREE.Group;
  jaw: THREE.Group;
  legs: THREE.Group[];
}

/** Pale, low, fast crawler. Faces -Z. */
export function buildHoundModel(): QuadrupedRig {
  const flesh = psxLambert({ color: 0xb4a088 });
  const dark = psxLambert({ color: 0x4a1a14 });
  const red = glow(0xff3020);

  const legs: THREE.Group[] = [];
  const legPositions: [number, number][] = [
    [-0.17, -0.42],
    [0.17, -0.42],
    [-0.17, 0.42],
    [0.17, 0.42],
  ];
  for (const [x, z] of legPositions) legs.push(joint(x, 0.62, z, box(0.07, 0.66, 0.07, flesh, [0, -0.33, 0])));

  const jaw = joint(0, -0.06, -0.2, box(0.16, 0.05, 0.36, dark, [0, -0.02, -0.18]));
  const head = joint(
    0,
    0.66,
    -0.62,
    box(0.2, 0.18, 0.46, flesh, [0, 0, -0.2]),
    box(0.04, 0.03, 0.02, red, [-0.06, 0.05, -0.44]),
    box(0.04, 0.03, 0.02, red, [0.06, 0.05, -0.44]),
    jaw,
  );
  const spine = box(0.34, 0.26, 1.1, flesh, [0, 0.68, 0]);
  const ribs = box(0.3, 0.12, 0.6, dark, [0, 0.53, -0.1]);
  const body = joint(0, 0, 0, spine, ribs, head, ...legs);
  const root = joint(0, 0, 0, body);
  return { root, body, head, jaw, legs };
}
