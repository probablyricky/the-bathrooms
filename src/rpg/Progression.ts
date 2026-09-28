import type { Rng } from '../utils/rng';
import { PERKS, type PerkDef } from './perks';
import { baseStats, type PlayerStats } from './Stats';

export interface XpLine {
  label: string;
  xp: number;
}

/** Run-long XP, character level, and chosen perks. */
export class Progression {
  xp = 0;
  level = 1;
  /** Level-ups earned but not yet spent on a perk. */
  pendingPicks = 0;
  private ranks = new Map<string, number>();

  reset(): void {
    this.xp = 0;
    this.level = 1;
    this.pendingPicks = 0;
    this.ranks.clear();
  }

  get xpToNext(): number {
    return 100 + (this.level - 1) * 60;
  }

  /** Returns the number of levels gained. */
  addXp(amount: number): number {
    this.xp += amount;
    let gained = 0;
    while (this.xp >= this.xpToNext) {
      this.xp -= this.xpToNext;
      this.level++;
      gained++;
    }
    this.pendingPicks += gained;
    return gained;
  }

  rank(perk: PerkDef): number {
    return this.ranks.get(perk.id) ?? 0;
  }

  /** Up to `count` distinct perks that aren't maxed out. */
  offer(rng: Rng, count = 3): PerkDef[] {
    const pool = PERKS.filter((p) => this.rank(p) < p.maxRank);
    const picked: PerkDef[] = [];
    while (picked.length < count && pool.length > 0) {
      picked.push(pool.splice(Math.floor(rng.next() * pool.length), 1)[0]);
    }
    return picked;
  }

  /** Adds a rank without spending a level-up. */
  grant(perk: PerkDef): void {
    this.ranks.set(perk.id, this.rank(perk) + 1);
  }

  choose(perk: PerkDef): void {
    this.ranks.set(perk.id, this.rank(perk) + 1);
    this.pendingPicks = Math.max(0, this.pendingPicks - 1);
  }

  /** Perks applied on top of `base` (class, upgrades, and curses). */
  stats(base: PlayerStats = baseStats()): PlayerStats {
    const s = { ...base };
    for (const perk of PERKS) for (let i = 0; i < this.rank(perk); i++) perk.apply(s);
    return s;
  }
}
