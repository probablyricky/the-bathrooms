import type { ItemId } from '../rpg/items';
import type { PlayerStats } from '../rpg/Stats';

export interface UpgradeDef {
  id: string;
  name: string;
  description: string;
  /** Toilet paper cost of each rank; length = max rank. */
  costs: readonly number[];
  /** Applied once per owned rank. */
  apply: (stats: PlayerStats) => void;
  /** Given at the start of every run, once per owned rank. */
  startItem: ItemId | null;
}

/** Permanent Break Room upgrades bought with toilet paper. */
export const UPGRADES: readonly UpgradeDef[] = [
  {
    id: 'kegel',
    name: 'Kegel Exercises',
    description: 'Bladder fills 5% slower.',
    costs: [10, 20, 35],
    apply: (s) => (s.bladderRate *= 0.95),
    startItem: null,
  },
  {
    id: 'fiber',
    name: 'Fiber Supplement',
    description: 'Farts build 8% less shart risk.',
    costs: [10, 20, 35],
    apply: (s) => (s.fartPressure *= 0.92),
    startItem: null,
  },
  {
    id: 'slippers',
    name: 'Office Slippers',
    description: 'Footsteps 10% quieter.',
    costs: [10, 20, 35],
    apply: (s) => (s.stepNoise *= 0.9),
    startItem: null,
  },
  {
    id: 'spare_diaper',
    name: 'Spare Diaper',
    description: 'Start every run with an Adult Diaper.',
    costs: [25],
    apply: () => {},
    startItem: 'diaper',
  },
];
