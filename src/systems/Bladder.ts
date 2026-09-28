import { BLADDER, PLAYER } from '../config';
import { clamp } from '../utils/math';

/** The core timer: fills over time, faster while sprinting. Full = accident. */
export class Bladder {
  level: number = BLADDER.startLevel;
  private rate = 0;

  /** @param secondsToFull time from the starting level to full at a walking pace. */
  reset(secondsToFull: number): void {
    this.level = BLADDER.startLevel;
    this.rate = (1 - BLADDER.startLevel) / Math.max(1, secondsToFull);
  }

  update(dt: number, sprinting: boolean, rateMultiplier = 1): void {
    const mult = (sprinting ? PLAYER.sprintBladderMultiplier : 1) * rateMultiplier;
    this.level = clamp(this.level + this.rate * mult * dt, 0, 1);
  }

  get full(): boolean {
    return this.level >= 1;
  }

  /** Seconds left at walking pace. */
  get secondsLeft(): number {
    return this.rate > 0 ? (1 - this.level) / this.rate : Infinity;
  }
}
