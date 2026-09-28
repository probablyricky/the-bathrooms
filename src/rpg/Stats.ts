/** Multipliers and bonuses applied on top of the base tuning in config.ts. Perks modify these. */
export interface PlayerStats {
  bladderRate: number;
  staminaDrain: number;
  staminaRegen: number;
  moveSpeed: number;
  fartPressure: number;
  fartNoise: number;
  stepNoise: number;
  /** Extra item pickups spawned per floor. */
  pickupBonus: number;
}

export function baseStats(): PlayerStats {
  return {
    bladderRate: 1,
    staminaDrain: 1,
    staminaRegen: 1,
    moveSpeed: 1,
    fartPressure: 1,
    fartNoise: 1,
    stepNoise: 1,
    pickupBonus: 0,
  };
}
