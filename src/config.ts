import type { CreatureTypeId } from './entities/creatureTypes';

/** World units are meters. The maze is a grid of CELL x CELL squares. */
export const CELL = 3;
export const WALL_HEIGHT = 3;

export const RENDER = {
  /** Internal render height in pixels; width follows the window aspect ratio. */
  height: 240,
  /** Vertex snapping grid as a fraction of the internal resolution (lower = wobblier). */
  snapScale: 0.5,
  /** 0 = perspective-correct textures, 1 = full PS1 affine warping. */
  affine: 0.85,
  fov: 70,
  fogColor: 0x5a4f26,
  fogNear: 3,
  fogFar: 24,
};

export const LIGHTING = {
  ambient: [0.2, 0.18, 0.12] as const,
  panelColor: [1.0, 0.93, 0.7] as const,
  toiletColor: [0.85, 0.95, 1.15] as const,
  radius: 7.5,
};

export const PLAYER = {
  radius: 0.32,
  walkSpeed: 3.4,
  sprintSpeed: 5.8,
  accel: 12,
  turnRate: 10,
  staminaDrain: 0.3,
  staminaRegen: 0.18,
  /** Sprinting jostles the bladder. */
  sprintBladderMultiplier: 1.5,
  /** Near-full bladder slows you down. */
  urgencySlowdown: 0.22,
};

export const CAMERA = {
  pivotHeight: 1.55,
  shoulderOffset: 0.55,
  distance: 2.3,
  mouseSensitivity: 0.0022,
  keyTurnSpeed: 2.4,
  minPitch: -1.0,
  maxPitch: 0.6,
};

export const BLADDER = {
  startLevel: 0.25,
  /** Seconds to go from startLevel to full = optimal path time * slack + bonus. */
  bonusSeconds: 20,
};

export const GUT = {
  /** Pressure added per fart (0..1 scale; 1 = you pooped your pants). */
  fartPressure: 0.3,
  /** Farting again while still boosted costs this much more pressure. */
  chainPenalty: 1.5,
  /** Pressure that settles back down per second while not boosting. */
  recoveryPerSecond: 0.035,
  boostSeconds: 1.5,
  boostSpeedMultiplier: 1.6,
  cooldownSeconds: 0.35,
  /** Farts are loud: creatures hear them from further than sprinting. */
  hearingMultiplier: 1.5,
};

export interface CreatureSpawn {
  type: CreatureTypeId;
  count: number;
}

export interface LevelDef {
  name: string;
  /** Grid size in cells (odd numbers work best). */
  width: number;
  height: number;
  roomCount: number;
  loopChance: number;
  lightDensity: number;
  /** Multiplier on the optimal path time to get the bladder timer. */
  bladderSlack: number;
  /** Item pickups lying around the floor. */
  pickups: number;
  creatures: CreatureSpawn[];
}

export const LEVELS: LevelDef[] = [
  {
    name: 'The Lobby',
    width: 19,
    height: 19,
    roomCount: 3,
    loopChance: 0.08,
    lightDensity: 0.5,
    bladderSlack: 2.4,
    pickups: 4,
    creatures: [{ type: 'smiler', count: 1 }],
  },
  {
    name: 'Moist Carpet Wing',
    width: 23,
    height: 23,
    roomCount: 4,
    loopChance: 0.1,
    lightDensity: 0.45,
    bladderSlack: 2.1,
    pickups: 5,
    creatures: [{ type: 'smiler', count: 2 }],
  },
  {
    name: 'The Hum',
    width: 27,
    height: 27,
    roomCount: 5,
    loopChance: 0.12,
    lightDensity: 0.4,
    bladderSlack: 1.9,
    pickups: 6,
    creatures: [
      { type: 'smiler', count: 2 },
      { type: 'hound', count: 1 },
    ],
  },
  {
    name: 'Endless Office',
    width: 31,
    height: 31,
    roomCount: 7,
    loopChance: 0.12,
    lightDensity: 0.35,
    bladderSlack: 1.8,
    pickups: 7,
    creatures: [
      { type: 'smiler', count: 3 },
      { type: 'hound', count: 2 },
    ],
  },
];

/** The hidden floor reached by reading every scripture page in one run. */
export const SECRET_FLOOR: LevelDef = {
  name: 'The Twin Thrones',
  width: 21,
  height: 21,
  roomCount: 3,
  loopChance: 0.2,
  lightDensity: 0.25,
  bladderSlack: 1.8,
  pickups: 3,
  creatures: [
    { type: 'smiler', count: 2 },
    { type: 'hound', count: 2 },
  ],
};

export const SECRETS = {
  /** Chance per floor that a hidden Golden Door shrine is carved into the maze. */
  shrineChance: 0.5,
};

/** Hand-authored levels first, then procedurally escalating ones. */
export function getLevelDef(index: number): LevelDef {
  if (index < LEVELS.length) return LEVELS[index];
  const extra = index - LEVELS.length + 1;
  const size = Math.min(51, 31 + extra * 4) | 1;
  return {
    name: `Sub-Level ${index + 1}`,
    width: size,
    height: size,
    roomCount: 7 + extra,
    loopChance: 0.14,
    lightDensity: Math.max(0.2, 0.35 - extra * 0.03),
    bladderSlack: Math.max(1.5, 1.8 - extra * 0.05),
    pickups: 7 + extra,
    creatures: [
      { type: 'smiler', count: 3 + Math.floor(extra / 2) },
      { type: 'hound', count: 2 + Math.floor(extra / 2) },
    ],
  };
}
