import * as THREE from 'three';
import type { Rng } from '../utils/rng';
import { buildBucket, buildPortaPotty, buildSquatToilet, buildToilet, buildUrinalTrough } from './props';

export interface ToiletDef {
  id: string;
  name: string;
  /** Relative spawn frequency. */
  weight: number;
  /** Earliest floor index it can appear on. */
  minFloor: number;
  beamColor: number;
  /** Model faces -Z, back against the wall at +Z. */
  build: () => THREE.Group;
}

/** Bathroom fixtures that can appear as a floor's goal. */
export const TOILET_TYPES = {
  porcelain: {
    id: 'porcelain',
    name: 'Porcelain Toilet',
    weight: 5,
    minFloor: 0,
    beamColor: 0xbfe6ff,
    build: () => buildToilet(),
  },
  golden: {
    id: 'golden',
    name: 'Golden Toilet',
    weight: 1,
    minFloor: 0,
    beamColor: 0xffe060,
    build: () => buildToilet({ porcelain: 0xe8b830, seat: 0xc89820, water: 0xf0d040 }),
  },
  squat: {
    id: 'squat',
    name: 'Squat Toilet',
    weight: 3,
    minFloor: 1,
    beamColor: 0xd0f0d0,
    build: () => buildSquatToilet(),
  },
  trough: {
    id: 'trough',
    name: 'Urinal Trough',
    weight: 3,
    minFloor: 1,
    beamColor: 0xe0e8ff,
    build: () => buildUrinalTrough(),
  },
  portapotty: {
    id: 'portapotty',
    name: 'Porta-Potty',
    weight: 3,
    minFloor: 2,
    beamColor: 0x80a8ff,
    build: () => buildPortaPotty(),
  },
  bucket: {
    id: 'bucket',
    name: "Janitor's Bucket",
    weight: 2,
    minFloor: 2,
    beamColor: 0xf0d080,
    build: () => buildBucket(),
  },
} satisfies Record<string, ToiletDef>;

export type ToiletId = keyof typeof TOILET_TYPES;

export const TOILET_LIST: readonly ToiletDef[] = Object.values(TOILET_TYPES);

export function pickToilet(rng: Rng, floorIndex: number): ToiletDef {
  const pool = TOILET_LIST.filter((t) => t.weight > 0 && t.minFloor <= floorIndex);
  let roll = rng.next() * pool.reduce((sum, t) => sum + t.weight, 0);
  return pool.find((t) => (roll -= t.weight) < 0) ?? TOILET_TYPES.porcelain;
}
