const KEY = 'hold-it-save-v1';

interface SaveState {
  toilets: string[];
  shrines: number;
  trueEnding: boolean;
  bestFloor: number;
  toiletPaper: number;
  upgrades: Record<string, number>;
  classes: string[];
  selectedClass: string;
  bestScore: number;
}

function blank(): SaveState {
  return {
    toilets: [],
    shrines: 0,
    trueEnding: false,
    bestFloor: 0,
    toiletPaper: 0,
    upgrades: {},
    classes: [],
    selectedClass: '',
    bestScore: 0,
  };
}

const strings = (v: unknown[]): string[] => v.filter((t): t is string => typeof t === 'string');

function parse(raw: string | null): SaveState {
  if (!raw) return blank();
  try {
    const v: unknown = JSON.parse(raw);
    if (typeof v !== 'object' || v === null) return blank();
    const s = blank();
    if ('toilets' in v && Array.isArray(v.toilets)) s.toilets = strings(v.toilets);
    if ('shrines' in v && typeof v.shrines === 'number') s.shrines = v.shrines;
    if ('trueEnding' in v && typeof v.trueEnding === 'boolean') s.trueEnding = v.trueEnding;
    if ('bestFloor' in v && typeof v.bestFloor === 'number') s.bestFloor = v.bestFloor;
    if ('toiletPaper' in v && typeof v.toiletPaper === 'number') s.toiletPaper = Math.max(0, v.toiletPaper);
    if ('upgrades' in v && typeof v.upgrades === 'object' && v.upgrades !== null) {
      for (const [id, rank] of Object.entries(v.upgrades)) if (typeof rank === 'number') s.upgrades[id] = rank;
    }
    if ('classes' in v && Array.isArray(v.classes)) s.classes = strings(v.classes);
    if ('selectedClass' in v && typeof v.selectedClass === 'string') s.selectedClass = v.selectedClass;
    if ('bestScore' in v && typeof v.bestScore === 'number') s.bestScore = v.bestScore;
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

  get toiletPaper(): number {
    return this.state.toiletPaper;
  }

  addToiletPaper(amount: number): void {
    this.state.toiletPaper += amount;
    this.write();
  }

  /** Returns false (and spends nothing) if there isn't enough toilet paper. */
  spend(amount: number): boolean {
    if (this.state.toiletPaper < amount) return false;
    this.state.toiletPaper -= amount;
    this.write();
    return true;
  }

  upgradeRank(id: string): number {
    return this.state.upgrades[id] ?? 0;
  }

  raiseUpgrade(id: string): void {
    this.state.upgrades[id] = this.upgradeRank(id) + 1;
    this.write();
  }

  hasClass(id: string): boolean {
    return this.state.classes.includes(id);
  }

  unlockClass(id: string): void {
    if (this.hasClass(id)) return;
    this.state.classes.push(id);
    this.write();
  }

  get selectedClass(): string {
    return this.state.selectedClass;
  }

  selectClass(id: string): void {
    this.state.selectedClass = id;
    this.write();
  }

  get bestScore(): number {
    return this.state.bestScore;
  }

  recordScore(score: number): void {
    if (score <= this.state.bestScore) return;
    this.state.bestScore = score;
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
