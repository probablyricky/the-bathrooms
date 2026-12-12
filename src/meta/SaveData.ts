const KEY = 'the-bathrooms-save-v1';
const LEGACY_KEY = 'hold-it-save-v1';

interface SaveState {
  bestFloor: number;
}

function blank(): SaveState {
  return { bestFloor: 0 };
}

function parse(raw: string | null): SaveState {
  if (!raw) return blank();
  try {
    const v: unknown = JSON.parse(raw);
    if (typeof v !== 'object' || v === null) return blank();
    const s = blank();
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

/** Run progress that survives between sessions, kept in localStorage. */
export class SaveData {
  private state: SaveState = parse(storage()?.getItem(KEY) ?? storage()?.getItem(LEGACY_KEY) ?? null);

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
