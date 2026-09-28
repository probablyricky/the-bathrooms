const KEY = 'hold-it-save-v1';

interface SaveState {
  toilets: string[];
  shrines: number;
  trueEnding: boolean;
  bestFloor: number;
}

function blank(): SaveState {
  return { toilets: [], shrines: 0, trueEnding: false, bestFloor: 0 };
}

function parse(raw: string | null): SaveState {
  if (!raw) return blank();
  try {
    const v: unknown = JSON.parse(raw);
    if (typeof v !== 'object' || v === null) return blank();
    const s = blank();
    if ('toilets' in v && Array.isArray(v.toilets)) s.toilets = v.toilets.filter((t): t is string => typeof t === 'string');
    if ('shrines' in v && typeof v.shrines === 'number') s.shrines = v.shrines;
    if ('trueEnding' in v && typeof v.trueEnding === 'boolean') s.trueEnding = v.trueEnding;
    if ('bestFloor' in v && typeof v.bestFloor === 'number') s.bestFloor = v.bestFloor;
    return s;
  } catch {
    return blank();
  }
}

function storage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/** Progress that survives between runs (codex, secrets, endings), kept in localStorage. */
export class SaveData {
  private state: SaveState = parse(storage()?.getItem(KEY) ?? null);

  hasToilet(id: string): boolean {
    return this.state.toilets.includes(id);
  }

  /** Returns true if this is a new codex entry. */
  unlockToilet(id: string): boolean {
    if (this.hasToilet(id)) return false;
    this.state.toilets.push(id);
    this.write();
    return true;
  }

  get toiletCount(): number {
    return this.state.toilets.length;
  }

  get shrines(): number {
    return this.state.shrines;
  }

  recordShrine(): void {
    this.state.shrines++;
    this.write();
  }

  get trueEnding(): boolean {
    return this.state.trueEnding;
  }

  completeTrueEnding(): void {
    this.state.trueEnding = true;
    this.write();
  }

  get bestFloor(): number {
    return this.state.bestFloor;
  }

  recordFloor(floor: number): void {
    if (floor <= this.state.bestFloor) return;
    this.state.bestFloor = floor;
    this.write();
  }

  private write(): void {
    try {
      storage()?.setItem(KEY, JSON.stringify(this.state));
    } catch {
      // Storage full or disabled: progress just won't persist.
    }
  }
}
