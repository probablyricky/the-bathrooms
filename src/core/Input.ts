type Axis = 'forward' | 'strafe';

const BINDINGS: Record<Axis, { pos: string[]; neg: string[] }> = {
  forward: { pos: ['KeyW', 'ArrowUp'], neg: ['KeyS', 'ArrowDown'] },
  strafe: { pos: ['KeyD'], neg: ['KeyA'] },
};

/**
 * Keyboard + mouse input. Mouse look uses pointer lock when available and
 * falls back to click-and-drag (e.g. inside iframes that block pointer lock).
 */
export class Input {
  private keys = new Set<string>();
  private pressed = new Set<string>();
  private dx = 0;
  private dy = 0;
  private dragging = false;
  locked = false;
  onLockChange: (locked: boolean) => void = () => {};

  constructor(private element: HTMLElement) {
    window.addEventListener('keydown', (e) => {
      if (!this.keys.has(e.code)) this.pressed.add(e.code);
      this.keys.add(e.code);
      if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());
    window.addEventListener('mousemove', (e) => {
      if (this.locked || this.dragging) {
        this.dx += e.movementX;
        this.dy += e.movementY;
      }
    });
    element.addEventListener('mousedown', () => {
      if (!this.locked) this.dragging = true;
    });
    window.addEventListener('mouseup', () => (this.dragging = false));
    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === this.element;
      this.onLockChange(this.locked);
    });
  }

  requestLock(): void {
    if (this.locked) return;
    try {
      Promise.resolve(this.element.requestPointerLock()).catch(() => {});
    } catch {
      // Pointer lock unavailable; drag-to-look still works.
    }
  }

  releaseLock(): void {
    if (this.locked) document.exitPointerLock();
  }

  isDown(code: string): boolean {
    return this.keys.has(code);
  }

  /** True once per key press. */
  wasPressed(code: string): boolean {
    return this.pressed.has(code);
  }

  axis(name: Axis): number {
    const b = BINDINGS[name];
    let v = 0;
    if (b.pos.some((k) => this.keys.has(k))) v += 1;
    if (b.neg.some((k) => this.keys.has(k))) v -= 1;
    return v;
  }

  /** Keyboard turning (arrow left/right), -1..1. */
  get turn(): number {
    return (this.keys.has('ArrowRight') ? 1 : 0) - (this.keys.has('ArrowLeft') ? 1 : 0);
  }

  get sprint(): boolean {
    return this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
  }

  consumeMouse(): { dx: number; dy: number } {
    const out = { dx: this.dx, dy: this.dy };
    this.dx = 0;
    this.dy = 0;
    return out;
  }

  /** Call at the end of every frame. */
  endFrame(): void {
    this.pressed.clear();
  }
}
