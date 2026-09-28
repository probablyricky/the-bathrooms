export interface HudFrame {
  bladder: number;
  stamina: number;
  /** 0..1 fart pressure; 1 = pooped. */
  gut: number;
  boosting: boolean;
  elapsed: number;
}

export interface InventorySlot {
  keyLabel: string;
  name: string;
  count: number;
  color: string;
}

export interface PerkCard {
  name: string;
  description: string;
  rankLabel: string;
}

export interface MenuCard {
  name: string;
  description: string;
  label: string;
  tone: 'normal' | 'selected' | 'locked' | 'maxed';
  onClick: () => void;
}

export interface MenuSection {
  heading: string;
  cards: readonly MenuCard[];
}

export interface OverlayContent {
  title: string;
  body: string;
  hint: string;
  variant?: 'title' | 'pause' | 'win' | 'lose' | 'levelup' | 'menu';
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
  private xpLevel: HTMLElement;
  private xpFill: HTMLElement;
  private inventory: HTMLElement;
  private scripture: HTMLElement;
  private scriptureTimer = 0;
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
      <div class="hud-top">
        <div class="hud-left">
          <div class="hud-level"></div>
          <div class="hud-xp">LV <span class="xp-level"></span><div class="meter xp"><div class="fill"></div></div></div>
        </div>
        <span class="hud-timer"></span>
      </div>
      <div class="hud-inventory"></div>
      <div class="hud-scripture"><div class="scripture-title"></div><div class="scripture-text"></div></div>
      <div class="hud-meters">
        <div class="meter-label">BLADDER <span class="bladder-pct"></span></div>
        <div class="meter bladder"><div class="fill"></div></div>
        <div class="meter-label small">SHART RISK <span class="key-hint">[F] FART BOOST</span></div>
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
    this.xpLevel = q(this.hud, '.xp-level');
    this.xpFill = q(this.hud, '.xp .fill');
    this.inventory = q(this.hud, '.hud-inventory');
    this.scripture = q(this.hud, '.hud-scripture');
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

  setLevel(label: string): void {
    this.levelLabel.textContent = label.toUpperCase();
  }

  setProgress(level: number, xp: number, xpToNext: number): void {
    this.xpLevel.textContent = String(level);
    this.xpFill.style.width = `${Math.round((xp / xpToNext) * 100)}%`;
  }

  setInventory(slots: readonly InventorySlot[]): void {
    this.inventory.replaceChildren(
      ...slots.map((s) => {
        const row = el('div', `inv-slot${s.count > 0 ? '' : ' empty'}`);
        const key = el('span', 'inv-key');
        key.textContent = `[${s.keyLabel}]`;
        const name = el('span', 'inv-name');
        name.textContent = s.name.toUpperCase();
        name.style.color = s.color;
        const count = el('span', 'inv-count');
        count.textContent = `x${s.count}`;
        row.append(key, name, count);
        return row;
      }),
    );
  }

  /** Level-up screen: clickable perk cards (also selectable with 1-3 by the caller). */
  showPerkChoice(
    title: string,
    intro: string,
    cards: readonly PerkCard[],
    onPick: (index: number) => void,
    hint = 'CLICK A PERK OR PRESS 1-3',
  ): void {
    this.showOverlay({ title, body: `<p>${intro}</p>`, hint, variant: 'levelup' });
    const row = el('div', 'perk-row');
    cards.forEach((c, i) => {
      const card = el('button', 'perk-card');
      const head = el('div', 'perk-name');
      head.textContent = `${i + 1}. ${c.name}`;
      const desc = el('div', 'perk-desc');
      desc.textContent = c.description;
      const rank = el('div', 'perk-rank');
      rank.textContent = c.rankLabel;
      card.append(head, desc, rank);
      card.addEventListener('click', (e) => {
        e.stopPropagation();
        onPick(i);
      });
      row.appendChild(card);
    });
    this.overlayBody.appendChild(row);
  }

  /** Menu screen made of clickable card rows plus a start button. */
  showMenu(title: string, intro: string, sections: readonly MenuSection[], startLabel: string, onStart: () => void, hint: string): void {
    this.showOverlay({ title, body: intro, hint, variant: 'menu' });
    for (const section of sections) {
      const heading = el('div', 'menu-heading');
      heading.textContent = section.heading;
      const row = el('div', 'perk-row');
      for (const c of section.cards) {
        const card = el('button', `perk-card ${c.tone}`);
        const head = el('div', 'perk-name');
        head.textContent = c.name;
        const desc = el('div', 'perk-desc');
        desc.textContent = c.description;
        const label = el('div', 'perk-rank');
        label.textContent = c.label;
        card.append(head, desc, label);
        card.addEventListener('click', (e) => {
          e.stopPropagation();
          c.onClick();
        });
        row.appendChild(card);
      }
      this.overlayBody.append(heading, row);
    }
    const start = el('button', 'menu-start');
    start.textContent = startLabel;
    start.addEventListener('click', (e) => {
      e.stopPropagation();
      onStart();
    });
    this.overlayBody.appendChild(start);
  }

  showScripture(title: string, text: string, seconds = 9): void {
    q(this.scripture, '.scripture-title').textContent = title;
    q(this.scripture, '.scripture-text').textContent = text;
    this.scripture.classList.add('visible');
    this.scriptureTimer = seconds;
  }

  hideScripture(): void {
    this.scriptureTimer = 0;
    this.scripture.classList.remove('visible');
  }

  showToast(text: string, seconds = 3): void {
    this.toast.textContent = text;
    this.toast.classList.add('visible');
    this.toastTimer = seconds;
  }

  update(dt: number, f: HudFrame): void {
    if (this.scriptureTimer > 0) {
      this.scriptureTimer -= dt;
      if (this.scriptureTimer <= 0) this.scripture.classList.remove('visible');
    }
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
