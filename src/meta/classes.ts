import type { ItemId } from '../rpg/items';
import type { PlayerStats } from '../rpg/Stats';

export interface ClassDef {
  id: string;
  name: string;
  description: string;
  /** Toilet paper to unlock; 0 = available from the start. */
  cost: number;
  apply: (stats: PlayerStats) => void;
  startItems: Partial<Record<ItemId, number>>;
}

/** Pilgrim classes picked in the Break Room. Add an entry to add a class. */
export const CLASSES: readonly ClassDef[] = [
  {
    id: 'office_worker',
    name: 'Office Worker',
    description: 'No strengths, no weaknesses. Just a guy who really has to piss.',
    cost: 0,
    apply: () => {},
    startItems: {},
  },
  {
    id: 'intern',
    name: 'The Intern',
    description: 'Young legs: 10% faster, stamina drains 20% slower. Tiny bladder: fills 15% faster.',
    cost: 20,
    apply: (s) => {
      s.moveSpeed *= 1.1;
      s.staminaDrain *= 0.8;
      s.bladderRate *= 1.15;
    },
    startItems: {},
  },
  {
    id: 'janitor',
    name: 'The Janitor',
    description: 'Knows these halls. Footsteps 25% quieter, starts with 2 Almond Water. Bad knees: 5% slower.',
    cost: 30,
    apply: (s) => {
      s.stepNoise *= 0.75;
      s.moveSpeed *= 0.95;
    },
    startItems: { almond_water: 2 },
  },
  {
    id: 'prophet',
    name: 'The Prophet',
    description: 'Chosen of Skathoth. Farts build 40% less shart risk and are 30% quieter. Bladder fills 10% faster.',
    cost: 50,
    apply: (s) => {
      s.fartPressure *= 0.6;
      s.fartNoise *= 0.7;
      s.bladderRate *= 1.1;
    },
    startItems: {},
  },
];
