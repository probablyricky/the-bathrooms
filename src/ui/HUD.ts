export interface HudFrame {
  bladder: number;
  stamina: number;
  /** 0..1 fart pressure; 1 = pooped. */
  gut: number;
  boosting: boolean;
  elapsed: number;
}

export interface OverlayContent {
  title: string;
  body: string;
  hint: string;
  variant?: 'title' | 'pause' | 'win' | 'lose';
}

const formatTime = (s: number): string => {
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${m}:${sec.toString().padStart(2, '0')}`;
};

/** DOM overlay: meters, level label, toasts, and full-screen menus. */
export class HUD {
  private hud: HTMLElement;
  private bladderFill: HTMLElement;
  private bladderPct: HTMLElement;
  private staminaFill: HTMLElement;
  private gutFill: HTMLElement;
  private levelLabel: HTMLElement;
  private timer: HTMLElement;
  private toast: HTMLElement;
  private toastTimer = 0;
  readonly overlay: HTMLElement;
  private overlayTitle: HTMLElement;
  private overlayBody: HTMLElement;
  private overlayHint: HTMLElement;

  constructor(parent: HTMLElement) {
    this.hud = el('div', 'hud');
    this.hud.innerHTML = `
      <div class="hud-top"><span class="hud-level"></span><span class="hud-timer"></span></div>
      <div class="hud-meters">
        <div class="meter-label">BLADDER <span class="bladder-pct"></span></div>
        <div class="meter bladder"><div class="fill"></div></div>
        <div class="meter-label small">GUT PRESSURE <span class="key-hint">[F] FART BOOST</span></div>
        <div class="meter gut"><div class="fill"></div></div>
        <div class="meter-label small">STAMINA</div>
        <div class="meter stamina"><div class="fill"></div></div>
      </div>
      <div class="hud-toast"></div>`;
    parent.appendChild(this.hud);
    this.bladderFill = q(this.hud, '.bladder .fill');
    this.bladderPct = q(this.hud, '.bladder-pct');
    this.staminaFill = q(this.hud, '.stamina .fill');
    this.gutFill = q(this.hud, '.gut .fill');
    this.levelLabel = q(this.hud, '.hud-level');
    this.timer = q(this.hud, '.hud-timer');
    this.toast = q(this.hud, '.hud-toast');

    this.overlay = el('div', 'overlay');
    this.overlay.innerHTML = `<div class="overlay-inner"><h1></h1><div class="overlay-body"></div><div class="overlay-hint"></div></div>`;
    parent.appendChild(this.overlay);
    this.overlayTitle = q(this.overlay, 'h1');
    this.overlayBody = q(this.overlay, '.overlay-body');
    this.overlayHint = q(this.overlay, '.overlay-hint');
  }

  setHudVisible(visible: boolean): void {
    this.hud.classList.toggle('hidden', !visible);
  }

  setLevel(index: number, name: string): void {
    this.levelLabel.textContent = `LEVEL ${index + 1} — ${name.toUpperCase()}`;
  }

  showToast(text: string, seconds = 3): void {
    this.toast.textContent = text;
    this.toast.classList.add('visible');
    this.toastTimer = seconds;
  }

  update(dt: number, f: HudFrame): void {
    const pct = Math.round(f.bladder * 100);
    this.bladderFill.style.width = `${pct}%`;
    const hue = 55 - 55 * Math.min(1, Math.max(0, (f.bladder - 0.4) / 0.6));
    this.bladderFill.style.background = `hsl(${hue}, 90%, 50%)`;
    this.bladderFill.parentElement?.classList.toggle('critical', f.bladder > 0.85);
    this.bladderPct.textContent = `${pct}%`;
    this.staminaFill.style.width = `${Math.round(f.stamina * 100)}%`;
    this.gutFill.style.width = `${Math.round(f.gut * 100)}%`;
    this.gutFill.parentElement?.classList.toggle('critical', f.gut > 0.7);
    this.gutFill.parentElement?.classList.toggle('boosting', f.boosting);
    this.timer.textContent = formatTime(f.elapsed);

    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.toast.classList.remove('visible');
    }
  }

  showOverlay(c: OverlayContent): void {
    this.overlayTitle.textContent = c.title;
    this.overlayBody.innerHTML = c.body;
    this.overlayHint.textContent = c.hint;
    this.overlay.className = `overlay visible ${c.variant ?? ''}`;
  }

  hideOverlay(): void {
    this.overlay.className = 'overlay';
  }
}

function el(tag: string, className: string): HTMLElement {
  const e = document.createElement(tag);
  e.className = className;
  return e;
}

function q(root: HTMLElement, sel: string): HTMLElement {
  const e = root.querySelector<HTMLElement>(sel);
  if (!e) throw new Error(`HUD element missing: ${sel}`);
  return e;
}

export { formatTime };
