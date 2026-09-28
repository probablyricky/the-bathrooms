import type { PlayerStats } from '../rpg/Stats';

export interface CurseDef {
  id: string;
  name: string;
  description: string;
  apply: (stats: PlayerStats) => void;
  /** Multiplier on fog distance (lower = darker). */
  fogScale: number;
}

/** Each active curse adds this much to the score and toilet paper multiplier. */
export const CURSE_BONUS = 0.5;

/** Optional pre-run handicaps traded for a higher score and more toilet paper. */
export const CURSES: readonly CurseDef[] = [
  {
    id: 'taco_tuesday',
    name: 'Taco Tuesday',
    description: 'Farts build 60% more shart risk.',
    apply: (s) => (s.fartPressure *= 1.6),
    fogScale: 1,
  },
  {
    id: 'coffee_day',
    name: 'Coffee Day',
    description: 'Your bladder fills 25% faster.',
    apply: (s) => (s.bladderRate *= 1.25),
    fogScale: 1,
  },
  {
    id: 'lights_out',
    name: 'Lights Out',
    description: 'The fog rolls in. You can barely see.',
    apply: () => {},
    fogScale: 0.55,
  },
  {
    id: 'light_sleepers',
    name: 'Light Sleepers',
    description: 'Creatures hear you from 40% further away.',
    apply: (s) => {
      s.stepNoise *= 1.4;
      s.fartNoise *= 1.4;
    },
    fogScale: 1,
  },
];

export function curseMultiplier(active: ReadonlySet<string>): number {
  return 1 + CURSE_BONUS * CURSES.filter((c) => active.has(c.id)).length;
}
