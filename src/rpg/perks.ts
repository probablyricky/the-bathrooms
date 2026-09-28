import type { PlayerStats } from './Stats';

export interface PerkDef {
  id: string;
  name: string;
  description: string;
  maxRank: number;
  /** Applied once per rank. */
  apply: (stats: PlayerStats) => void;
}

/** Add a perk here and it joins the level-up pool automatically. */
export const PERKS: readonly PerkDef[] = [
  {
    id: 'iron_bladder',
    name: 'Iron Bladder',
    description: 'Piss fills up 12% slower.',
    maxRank: 3,
    apply: (s) => (s.bladderRate *= 0.88),
  },
  {
    id: 'marathoner',
    name: 'Marathoner',
    description: 'Stamina drains 20% slower and recovers 20% faster.',
    maxRank: 3,
    apply: (s) => {
      s.staminaDrain *= 0.8;
      s.staminaRegen *= 1.2;
    },
  },
  {
    id: 'steel_gut',
    name: 'Steel Gut',
    description: 'Farts build 20% less shart risk.',
    maxRank: 3,
    apply: (s) => (s.fartPressure *= 0.8),
  },
  {
    id: 'silent_but_deadly',
    name: 'Silent But Deadly',
    description: 'Your farts are 35% quieter. Still smell like death.',
    maxRank: 2,
    apply: (s) => (s.fartNoise *= 0.65),
  },
  {
    id: 'sneaky_shoes',
    name: 'Sneaky Shoes',
    description: 'Creatures hear your footsteps from 30% less far.',
    maxRank: 2,
    apply: (s) => (s.stepNoise *= 0.7),
  },
  {
    id: 'quick_feet',
    name: 'Quick Feet',
    description: 'Move 6% faster.',
    maxRank: 3,
    apply: (s) => (s.moveSpeed *= 1.06),
  },
  {
    id: 'scavenger',
    name: 'Scavenger',
    description: '+2 items lying around on every floor.',
    maxRank: 2,
    apply: (s) => (s.pickupBonus += 2),
  },
];
