import * as THREE from 'three';
import type { Rng } from '../utils/rng';
import { buildBucket, buildPortaPotty, buildSquatToilet, buildToilet, buildUrinalTrough } from './props';

export interface ToiletDef {
  id: string;
  name: string;
  /** Codex entry text. */
  lore: string;
  /** Relative spawn frequency; 0 = only placed on purpose. */
  weight: number;
  /** Earliest floor index it can appear on. */
  minFloor: number;
  beamColor: number;
  /** Model faces -Z, back against the wall at +Z. */
  build: () => THREE.Group;
}

/** Codex of thrones. Add an entry here and it can show up as a level's goal. */
export const TOILET_TYPES = {
  porcelain: {
    id: 'porcelain',
    name: 'The Porcelain Throne',
    lore: 'The common altar. White, cold, and more beautiful than anything you have ever seen.',
    weight: 5,
    minFloor: 0,
    beamColor: 0xbfe6ff,
    build: () => buildToilet(),
  },
  golden: {
    id: 'golden',
    name: 'Golden Throne of Urinos',
    lore: 'Solid gold. The water is also gold. You try not to think about why.',
    weight: 1,
    minFloor: 0,
    beamColor: 0xffe060,
    build: () => buildToilet({ porcelain: 0xe8b830, seat: 0xc89820, water: 0xf0d040 }),
  },
  squat: {
    id: 'squat',
    name: 'The Humbling Pit',
    lore: 'A squat toilet. The Two demand you kneel before them, one way or another.',
    weight: 3,
    minFloor: 1,
    beamColor: 0xd0f0d0,
    build: () => buildSquatToilet(),
  },
  trough: {
    id: 'trough',
    name: 'Trough of Many Pilgrims',
    lore: 'A steel urinal trough. It has seen things. It is still a little warm.',
    weight: 3,
    minFloor: 1,
    beamColor: 0xe0e8ff,
    build: () => buildUrinalTrough(),
  },
  portapotty: {
    id: 'portapotty',
    name: 'The Blue Confessional',
    lore: 'A porta-potty. Nobody knows how it got down here. Do not look down the hole.',
    weight: 3,
    minFloor: 2,
    beamColor: 0x80a8ff,
    build: () => buildPortaPotty(),
  },
  bucket: {
    id: 'bucket',
    name: 'The Janitor’s Bucket',
    lore: 'Not a toilet. The Two accepted it anyway. Desperation is its own kind of prayer.',
    weight: 2,
    minFloor: 2,
    beamColor: 0xf0d080,
    build: () => buildBucket(),
  },
  twin: {
    id: 'twin',
    name: 'The Twin Thrones',
    lore: 'Gold for Urinos, brown for Skathoth. Sitting here, you finally understand everything.',
    weight: 0,
    minFloor: 0,
    beamColor: 0xffb040,
    build: () => {
      const g = new THREE.Group();
      const gold = buildToilet({ porcelain: 0xe8b830, seat: 0xc89820, water: 0xf0d040 });
      gold.position.x = -0.5;
      const brown = buildToilet({ porcelain: 0x6a4020, seat: 0x4a2a10, water: 0x5a3a14 });
      brown.position.x = 0.5;
      g.add(gold, brown);
      return g;
    },
  },
} satisfies Record<string, ToiletDef>;

export type ToiletId = keyof typeof TOILET_TYPES;

export const TOILET_LIST: readonly ToiletDef[] = Object.values(TOILET_TYPES);

export function pickToilet(rng: Rng, floorIndex: number): ToiletDef {
  const pool = TOILET_LIST.filter((t) => t.weight > 0 && t.minFloor <= floorIndex);
  let roll = rng.next() * pool.reduce((sum, t) => sum + t.weight, 0);
  return pool.find((t) => (roll -= t.weight) < 0) ?? TOILET_TYPES.porcelain;
}
