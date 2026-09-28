import { GUT } from '../config';
import { clamp, smoothstep } from '../utils/math';

/** Fart boost: short bursts of speed that build pressure. Too much pressure = you pooped your pants. */
export class Gut {
  pressure = 0;
  private boost = 0;
  private cooldown = 0;

  reset(): void {
    this.pressure = 0;
    this.boost = 0;
    this.cooldown = 0;
  }

  /** Returns true if a fart happened. */
  tryFart(pressureMultiplier = 1): boolean {
    if (this.cooldown > 0 || this.blown) return false;
    const cost = GUT.fartPressure * pressureMultiplier * (this.boosting ? GUT.chainPenalty : 1);
    this.pressure = clamp(this.pressure + cost, 0, 1);
    this.boost = GUT.boostSeconds;
    this.cooldown = GUT.cooldownSeconds;
    return true;
  }

  relieve(amount: number): void {
    this.pressure = Math.max(0, this.pressure - amount);
  }

  update(dt: number): void {
    this.cooldown = Math.max(0, this.cooldown - dt);
    this.boost = Math.max(0, this.boost - dt);
    if (!this.boosting && !this.blown) this.pressure = Math.max(0, this.pressure - GUT.recoveryPerSecond * dt);
  }

  get boosting(): boolean {
    return this.boost > 0;
  }

  /** Eases back to 1 over the last part of the boost. */
  get speedMultiplier(): number {
    return 1 + (GUT.boostSpeedMultiplier - 1) * smoothstep(0, 0.4, this.boost);
  }

  get blown(): boolean {
    return this.pressure >= 1;
  }
}
