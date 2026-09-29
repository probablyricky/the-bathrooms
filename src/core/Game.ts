import * as THREE from 'three';
import { AudioSystem } from '../audio/AudioSystem';
import { BLADDER, CAMERA, PLAYER, RENDER, SECRETS, SECRET_FLOOR, getLevelDef } from '../config';
import { Creature, type CreatureContext } from '../entities/Creature';
import { CREATURE_TYPES } from '../entities/creatureTypes';
import { FartClouds } from '../entities/FartClouds';
import { Player } from '../entities/Player';
import { PS1Renderer } from '../render/PS1Renderer';
import {
  CREATURE_LORE,
  FINAL_VERSE_TOAST,
  floorLore,
  LEVEL_UP_LORE,
  LOSS_LORE,
  SCRIPTURE,
  SECRET_FLOOR_LORE,
  SHRINE_FOUND_TOAST,
  SHRINE_INTRO,
  TITLE_LORE,
  TRUE_ENDING,
  WIN_LORE,
} from '../lore/lore';
import { CLASSES, type ClassDef } from '../meta/classes';
import { CURSES, curseMultiplier } from '../meta/curses';
import { SaveData } from '../meta/SaveData';
import { scoreFloor, type FloorScore } from '../meta/score';
import { UPGRADES } from '../meta/upgrades';
import { Inventory, type InventorySnapshot } from '../rpg/Inventory';
import { ITEMS, ITEM_LIST } from '../rpg/items';
import type { PerkDef } from '../rpg/perks';
import { Progression, type XpLine } from '../rpg/Progression';
import { SHRINE_OFFERS } from '../rpg/shrine';
import { baseStats, type PlayerStats } from '../rpg/Stats';
import { createTextures, type TextureLibrary } from '../render/textures';
import { Bladder } from '../systems/Bladder';
import { Gut } from '../systems/Gut';
import { HUD, formatTime } from '../ui/HUD';
import { clamp, damp } from '../utils/math';
import { Rng, hashSeed } from '../utils/rng';
import { Level } from '../world/Level';
import { Pickups } from '../world/Pickups';
import { pickToilet, TOILET_LIST, TOILET_TYPES, type ToiletDef } from '../world/toiletTypes';
import { Input } from './Input';
import { OverShoulderCamera } from './OverShoulderCamera';

type GameState =
  | 'title'
  | 'playing'
  | 'paused'
  | 'dying'
  | 'winning'
  | 'won'
  | 'levelup'
  | 'lost'
  | 'shrine'
  | 'ending'
  | 'codex'
  | 'breakroom';
type LossReason = 'accident' | 'caught' | 'pooped';

const WIN_DISTANCE = 1.2;
const TRANSITION_SECONDS = 1.8;
const FADE_ACCIDENT = new THREE.Color(0.85, 0.72, 0.12);
const FADE_CAUGHT = new THREE.Color(0, 0, 0);
const FADE_WIN = new THREE.Color(1, 1, 1);
const FADE_POOPED = new THREE.Color(0.36, 0.22, 0.07);

const TITLE_BODY = `${TITLE_LORE}
  <p>You no-clipped out of reality into THE BATHROOMS: endless piss-yellow halls and not one working toilet in sight.<br/>
  Worse: you have to take the <em>biggest</em> leak of your life, and your ass is rumbling.</p>
  <p>Find the shitter before you piss yourself. Follow the <b>WC</b> arrows
  and the drip of running water. Don't let <i>them</i> catch you with your pants down.</p>
  <table class="controls">
    <tr><td>WASD / ↑↓</td><td>move</td></tr>
    <tr><td>MOUSE / ←→</td><td>look / turn</td></tr>
    <tr><td>SHIFT</td><td>sprint (sloshes the piss around)</td></tr>
    <tr><td>F</td><td>fart boost (push too hard and you'll shart)</td></tr>
    <tr><td>1 / 2 / 3</td><td>use item</td></tr>
    <tr><td>P / ESC</td><td>pause</td></tr>
  </table>`;

/** Owns the main loop, the state machine, and wires every system together. */
export class Game {
  private ps1: PS1Renderer;
  private scene = new THREE.Scene();
  private rig = new OverShoulderCamera();
  private input: Input;
  private hud: HUD;
  private audio = new AudioSystem();
  private textures: TextureLibrary;
  private player = new Player();
  private bladder = new Bladder();
  private gut = new Gut();
  private farts = new FartClouds();
  private level: Level | null = null;
  private creatures: Creature[] = [];
  private rng = new Rng(1);
  private progression = new Progression();
  private stats = baseStats();
  private inventory = new Inventory();
  private levelStartInventory: InventorySnapshot = new Map();
  private pickups: Pickups | null = null;
  private perkOffer: PerkDef[] = [];
  private reward: { lines: XpLine[]; total: number; newToilet: ToiletDef | null; floor: FloorScore | null } = {
    lines: [],
    total: 0,
    newToilet: null,
    floor: null,
  };
  private runBase: PlayerStats = baseStats();
  private activeCurses = new Set<string>();
  private runScore = 0;
  private menuNote = '';
  private fog = new THREE.Fog(RENDER.fogColor, RENDER.fogNear, RENDER.fogFar);
  private save = new SaveData();
  private onSecretFloor = false;
  private secretFloorDone = false;
  private shrineFound = false;
  private shrineUsed = false;
  private spotted = false;
  private pagesRead = 0;
  private pagesAtLevelStart = 0;
  private pagesThisFloor = 0;

  private state: GameState = 'title';
  private levelIndex = 0;
  private attempt = 0;
  private runSeed = 0;
  private elapsed = 0;
  private time = 0;
  private lastFrame = 0;
  private transition = 0;
  private lossReason: LossReason = 'accident';
  private killer: Creature | null = null;
  private fear = 0;
  private fade = 0;
  private fadeColor = new THREE.Color();
  private hadLock = false;
  private warned = { urgent: false, critical: false, gut: false };

  private playerField: Int32Array = new Int32Array(0);
  private playerCellKey = -1;

  constructor(
    canvas: HTMLCanvasElement,
    container: HTMLElement,
  ) {
    this.ps1 = new PS1Renderer(canvas);
    this.input = new Input(canvas);
    this.hud = new HUD(container);
    this.textures = createTextures();

    this.scene.background = new THREE.Color(RENDER.fogColor);
    this.scene.fog = this.fog;
    this.scene.add(new THREE.AmbientLight(0xfff0c8, 1.1));
    this.scene.add(new THREE.HemisphereLight(0xfff4d0, 0x5a4a28, 1.6));
    this.scene.add(this.player.object);
    this.scene.add(this.farts.group);

    window.addEventListener('resize', () => this.resize());
    this.resize();

    container.addEventListener('click', () => {
      if (this.state === 'playing') this.input.requestLock();
      else this.advance();
    });
    window.addEventListener('keydown', (e) => {
      if ((e.code === 'Enter' || e.code === 'Space') && this.state === 'breakroom') this.startRun();
      else if ((e.code === 'Enter' || e.code === 'Space') && this.state !== 'playing') this.advance();
      if (e.code === 'KeyB' && (this.state === 'lost' || this.state === 'paused')) this.showBreakRoom();
      const digit = ['Digit1', 'Digit2', 'Digit3'].indexOf(e.code);
      if (digit >= 0 && this.state === 'levelup') this.pickPerk(digit);
      if (digit >= 0 && this.state === 'shrine') this.pickShrine(digit);
      if (e.code === 'KeyC' && this.state === 'title') this.showCodex();
      else if ((e.code === 'KeyC' || e.code === 'Escape') && this.state === 'codex') this.showTitle();
    });
    this.input.onLockChange = (locked) => {
      if (locked) this.hadLock = true;
      else if (this.state === 'playing' && this.hadLock) this.pause();
    };
  }

  start(): void {
    this.loadLevel(0, true);
    this.hud.setHudVisible(false);
    this.showTitle();
    requestAnimationFrame(this.frame);
  }

  private showTitle(): void {
    this.state = 'title';
    const s = this.save;
    const summary = `<p class="codex-line">CODEX ${s.toiletCount}/${TOILET_LIST.length} THRONES · ${s.shrines} SHRINES FOUND · ${s.trueEnding ? 'THE HOLDER' : '???'}<br/>${s.toiletPaper} TOILET PAPER · BEST RUN ${s.bestScore}</p>`;
    this.hud.showOverlay({ title: 'HOLD IT', body: TITLE_BODY + summary, hint: 'CLICK TO START · PRESS C FOR THE CODEX', variant: 'title' });
  }

  private showCodex(): void {
    this.state = 'codex';
    const s = this.save;
    const rows = TOILET_LIST.map((t) =>
      s.hasToilet(t.id) ? `<tr><td>${t.name}</td><td>${t.lore}</td></tr>` : '<tr class="locked"><td>???</td><td>Not yet used. Keep going.</td></tr>',
    ).join('');
    this.hud.showOverlay({
      title: 'THE CODEX',
      body: `<p class="lore">Every Throne you relieve yourself on is recorded here, for the glory of the Two.</p>
        <table class="codex">${rows}</table>
        <p>Golden Door shrines found: ${s.shrines} · Deepest floor: ${s.bestFloor || '—'}</p>
        <p>True ending: ${s.trueEnding ? '<b class="piss">THE HOLDER</b>' : '??? <em>(read every verse in one run)</em>'}</p>`,
      hint: 'CLICK OR PRESS C TO GO BACK',
      variant: 'title',
    });
  }

  private resize(): void {
    this.ps1.resize(window.innerWidth, window.innerHeight, this.rig.camera);
  }

  /** Overlay click / Enter: moves the state machine forward. */
  private advance(): void {
    switch (this.state) {
      case 'title':
        this.audio.init();
        this.showBreakRoom();
        break;
      case 'codex':
        this.showTitle();
        break;
      case 'ending':
        this.onSecretFloor = false;
        this.secretFloorDone = true;
        if (this.progression.pendingPicks > 0) this.showPerkOffer();
        else this.goNext();
        break;
      case 'paused':
        this.resume();
        break;
      case 'won':
        if (this.progression.pendingPicks > 0) this.showPerkOffer();
        else this.goNext();
        break;
      case 'lost':
        this.attempt++;
        this.beginLevel();
        break;
      default:
        break;
    }
  }

  private selectedClass(): ClassDef {
    const id = this.save.selectedClass;
    return CLASSES.find((c) => c.id === id && this.classOwned(c)) ?? CLASSES[0];
  }

  private classOwned(c: ClassDef): boolean {
    return c.cost === 0 || this.save.hasClass(c.id);
  }

  /** Between-run screen: pick a class, buy upgrades with toilet paper, and opt into curses. */
  private showBreakRoom(): void {
    this.state = 'breakroom';
    this.input.releaseLock();
    this.hud.setHudVisible(false);
    this.fog.near = RENDER.fogNear;
    this.fog.far = RENDER.fogFar;
    const s = this.save;
    const chosen = this.selectedClass();
    const mult = curseMultiplier(this.activeCurses);
    const redraw = (note = ''): void => {
      this.menuNote = note;
      this.showBreakRoom();
    };
    const note = this.menuNote ? `<p class="lore">${this.menuNote}</p>` : '';
    this.menuNote = '';
    this.hud.showMenu(
      'THE BREAK ROOM',
      `<p>A flickering fluorescent light, a vending machine, a mop bucket. Spend your toilet paper and pick your poison.</p>
       <p class="tp-line">TOILET PAPER: ${s.toiletPaper} · SCORE MULTIPLIER: x${mult.toFixed(1)} · BEST RUN: ${s.bestScore}</p>${note}`,
      [
        {
          heading: 'PILGRIM',
          cards: CLASSES.map((c) => {
            const owned = this.classOwned(c);
            return {
              name: c.name,
              description: c.description,
              label: c === chosen ? 'SELECTED' : owned ? 'CLICK TO PICK' : `UNLOCK: ${c.cost} TP`,
              tone: c === chosen ? 'selected' : owned ? 'normal' : 'locked',
              onClick: () => {
                if (!owned) {
                  if (!s.spend(c.cost)) return redraw(`Not enough toilet paper for ${c.name}.`);
                  s.unlockClass(c.id);
                }
                s.selectClass(c.id);
                redraw();
              },
            };
          }),
        },
        {
          heading: 'UPGRADES (PERMANENT)',
          cards: UPGRADES.map((u) => {
            const rank = s.upgradeRank(u.id);
            const cost = u.costs[rank];
            return {
              name: u.name,
              description: u.description,
              label: cost === undefined ? `MAXED ${rank}/${u.costs.length}` : `RANK ${rank}/${u.costs.length} · BUY: ${cost} TP`,
              tone: cost === undefined ? 'maxed' : rank > 0 ? 'selected' : 'normal',
              onClick: () => {
                if (cost === undefined) return;
                if (!s.spend(cost)) return redraw(`Not enough toilet paper for ${u.name}.`);
                s.raiseUpgrade(u.id);
                redraw();
              },
            };
          }),
        },
        {
          heading: 'CURSES (OPTIONAL: EACH ONE +50% SCORE AND TOILET PAPER)',
          cards: CURSES.map((c) => {
            const on = this.activeCurses.has(c.id);
            return {
              name: c.name,
              description: c.description,
              label: on ? 'ACTIVE' : 'OFF',
              tone: on ? 'selected' : 'normal',
              onClick: () => {
                if (on) this.activeCurses.delete(c.id);
                else this.activeCurses.add(c.id);
                redraw();
              },
            };
          }),
        },
      ],
      'START RUN',
      () => this.startRun(),
      'PRESS ENTER TO START',
    );
  }

  private startRun(): void {
    if (this.state !== 'breakroom') return;
    const cls = this.selectedClass();
    const base = baseStats();
    cls.apply(base);
    this.inventory.clear();
    for (const [id, n] of Object.entries(cls.startItems)) {
      const item = ITEM_LIST.find((d) => d.id === id);
      if (item && n) this.inventory.add(item.id, n);
    }
    for (const u of UPGRADES) {
      const rank = this.save.upgradeRank(u.id);
      for (let i = 0; i < rank; i++) {
        u.apply(base);
        if (u.startItem) this.inventory.add(u.startItem);
      }
    }
    let fogScale = 1;
    for (const c of CURSES) {
      if (!this.activeCurses.has(c.id)) continue;
      c.apply(base);
      fogScale *= c.fogScale;
    }
    this.runBase = base;
    this.fog.near = RENDER.fogNear * fogScale;
    this.fog.far = RENDER.fogFar * fogScale;
    this.runSeed = (Date.now() ^ (Math.random() * 0xffffffff)) >>> 0;
    this.levelIndex = 0;
    this.attempt = 0;
    this.runScore = 0;
    this.progression.reset();
    this.pagesRead = 0;
    this.onSecretFloor = false;
    this.secretFloorDone = false;
    this.beginLevel();
  }

  /** After a clear: into the hidden Twin Thrones floor if every verse was read, otherwise one floor deeper. */
  private goNext(): void {
    if (!this.secretFloorDone && this.pagesRead >= SCRIPTURE.length) {
      this.onSecretFloor = true;
      this.attempt = 0;
      this.beginLevel();
    } else {
      this.nextLevel();
    }
  }

  private nextLevel(): void {
    this.levelIndex++;
    this.attempt = 0;
    this.beginLevel();
  }

  private beginLevel(): void {
    if (this.attempt === 0) {
      this.levelStartInventory = this.inventory.snapshot();
      this.pagesAtLevelStart = this.pagesRead;
    } else {
      this.inventory.restore(this.levelStartInventory);
      this.pagesRead = this.pagesAtLevelStart;
    }
    this.refreshInventory();
    this.refreshProgress();
    this.loadLevel(this.levelIndex, false);
    this.state = 'playing';
    this.hud.hideOverlay();
    this.hud.setHudVisible(true);
    this.hud.showToast('You gotta piss SO bad. Find the damn toilet.', 4);
    if (this.onSecretFloor) this.hud.showScripture('???', SECRET_FLOOR_LORE, 7);
    else this.hud.showScripture(`LEVEL ${this.levelIndex + 1}`, floorLore(this.levelIndex), 6);
    this.input.requestLock();
  }

  private loadLevel(index: number, preview: boolean): void {
    this.level?.dispose();
    for (const c of this.creatures) c.object.removeFromParent();
    this.creatures = [];

    const secret = this.onSecretFloor && !preview;
    const def = secret ? SECRET_FLOOR : getLevelDef(index);
    const seed = preview ? 0xb0a7 : hashSeed(this.runSeed, secret ? 0x7717 : index, this.attempt);
    const pickRng = new Rng(seed ^ 0x51a7);
    const toilet = secret ? TOILET_TYPES.twin : preview ? TOILET_TYPES.porcelain : pickToilet(pickRng, index);
    const shrine = !preview && !secret && pickRng.chance(SECRETS.shrineChance);
    const level = new Level(def, this.textures, seed, toilet, shrine);
    this.level = level;
    this.rng = new Rng(seed ^ 0x9e3779b9);
    this.scene.add(level.group);

    this.stats = this.progression.stats(this.runBase);
    this.player.stats = this.stats;
    this.player.reset(level.spawn, level.spawnYaw);
    this.player.setVisible(true);
    this.rig.yaw = level.spawnYaw;
    this.rig.pitch = -0.12;

    if (!preview) {
      for (const spawn of def.creatures) {
        const cells = level.creatureSpawnCells(spawn.count, this.rng);
        for (const c of cells) {
          const creature = new Creature(CREATURE_TYPES[spawn.type], level.grid.centerX(c.cx), level.grid.centerZ(c.cy), this.rng);
          this.creatures.push(creature);
          this.scene.add(creature.object);
        }
      }
    }
    const scriptures = this.pagesRead < SCRIPTURE.length ? 1 : 0;
    this.pickups = preview ? null : new Pickups(level, def.pickups + this.stats.pickupBonus, this.rng, scriptures);
    if (this.pickups) level.group.add(this.pickups.group);
    const offering = level.shrineOfferingPoint();
    if (this.pickups && offering && this.pagesRead + scriptures < SCRIPTURE.length) {
      this.pickups.add({ kind: 'scripture' }, offering.x, offering.z);
    }
    this.shrineFound = false;
    this.shrineUsed = false;
    this.spotted = false;
    this.pagesThisFloor = 0;
    this.hud.hideScripture();

    const walkSeconds = level.optimalPathLength / PLAYER.walkSpeed;
    this.bladder.reset(walkSeconds * def.bladderSlack + BLADDER.bonusSeconds);
    this.gut.reset();
    this.farts.clear();
    this.elapsed = 0;
    this.fear = 0;
    this.fade = 0;
    this.killer = null;
    this.playerCellKey = -1;
    this.warned = { urgent: false, critical: false, gut: false };
    this.hud.setLevel(secret ? `??? — ${def.name}` : `LEVEL ${index + 1} — ${def.name}`);
  }

  private pause(): void {
    if (this.state !== 'playing') return;
    this.state = 'paused';
    this.hud.showOverlay({ title: 'PAUSED', body: '<p>Clench. Your bladder is not paused.</p>', hint: 'CLICK TO RESUME · PRESS B TO QUIT TO THE BREAK ROOM', variant: 'pause' });
  }

  private resume(): void {
    this.state = 'playing';
    this.hud.hideOverlay();
    this.input.requestLock();
  }

  private frame = (now: number): void => {
    requestAnimationFrame(this.frame);
    const dt = this.lastFrame ? Math.min(0.05, (now - this.lastFrame) / 1000) : 0;
    this.lastFrame = now;
    this.time += dt;
    const level = this.level;
    if (!level) return;

    if (this.state === 'playing' && (this.input.wasPressed('KeyP') || (this.input.wasPressed('Escape') && !this.input.locked))) {
      this.pause();
    } else if (this.state === 'paused' && this.input.wasPressed('KeyP')) {
      this.resume();
    }

    switch (this.state) {
      case 'title':
      case 'breakroom':
        this.rig.yaw += dt * 0.12;
        this.rig.update(dt, this.player.position, level.grid, false, 0);
        break;
      case 'playing':
        this.updatePlaying(dt, level);
        break;
      case 'dying':
      case 'winning':
        this.updateTransition(dt, level);
        break;
      default:
        break;
    }

    level.update(dt);
    this.pickups?.update(this.time);
    this.ps1.render(this.scene, this.rig.camera, {
      time: this.time,
      urgency: this.state === 'title' ? 0 : this.bladder.level,
      fear: this.fear,
      fade: this.fade,
      fadeColor: this.fadeColor,
    });
    this.input.endFrame();
  };

  private updatePlaying(dt: number, level: Level): void {
    const { grid } = level;
    this.elapsed += dt;

    const look = this.input.consumeMouse();
    this.rig.look(look.dx, look.dy);
    this.rig.yaw -= this.input.turn * CAMERA.keyTurnSpeed * dt;

    this.useItems();
    const farted = this.input.wasPressed('KeyF') && this.gut.tryFart(this.stats.fartPressure);
    this.gut.update(dt);
    const move = this.player.update(dt, this.input, this.rig.yaw, grid, this.bladder.level, this.gut.speedMultiplier);
    this.bladder.update(dt, move.sprinting, this.stats.bladderRate);
    if (move.footstep) this.audio.footstep(move.sprinting);
    if (farted) {
      this.farts.emit(this.player.position, this.player.object.rotation.y, this.gut.blown ? 14 : 6);
      if (!this.gut.blown) this.audio.fart(this.gut.pressure > 0.6 ? 1.4 : 1);
    }
    this.farts.update(dt);

    const pos = this.player.position;
    this.collectPickups();
    const cell = grid.cellOf(pos.x, pos.z);
    const key = grid.idx(cell.cx, cell.cy);
    if (key !== this.playerCellKey) {
      this.playerCellKey = key;
      this.playerField = level.creatureGrid.distanceField([cell]);
    }
    if (level.isShrineCell(cell.cx, cell.cy)) {
      if (!this.shrineFound) {
        this.shrineFound = true;
        this.save.recordShrine();
        this.audio.blip('levelup');
        this.hud.showToast(SHRINE_FOUND_TOAST, 4);
      }
      const room = level.shrine?.room;
      if (!this.shrineUsed && room && room.cx === cell.cx && room.cy === cell.cy) {
        this.openShrine();
        return;
      }
    }

    const ctx: CreatureContext = {
      dt,
      time: this.time,
      grid: level.creatureGrid,
      rng: this.rng,
      playerPosition: pos,
      playerNoise: farted ? 3 : move.noise,
      noiseScale: farted ? this.stats.fartNoise : this.stats.stepNoise,
      playerField: this.playerField,
    };
    let fear = 0;
    for (const c of this.creatures) {
      c.update(ctx);
      if (c.state === 'chase') this.spotted = true;
      const d = c.distanceTo(pos);
      fear = Math.max(fear, clamp(1 - d / 14, 0, 1) * (c.state === 'chase' ? 1 : 0.45));
      if (d < c.def.catchRadius) this.lose('caught', c);
    }
    this.fear += (fear - this.fear) * damp(3, dt);

    const camDist = this.rig.update(dt, pos, grid, move.sprinting || this.gut.boosting, this.fear);
    this.player.setVisible(camDist > 0.45);

    if (!this.warned.urgent && this.bladder.level > 0.75) {
      this.warned.urgent = true;
      this.hud.showToast("It's starting to leak a little...", 3);
    }
    if (!this.warned.critical && this.bladder.level > 0.92) {
      this.warned.critical = true;
      this.hud.showToast('OH SHIT OH SHIT OH SHIT', 3);
    }
    if (!this.warned.gut && this.gut.pressure > 0.65) {
      this.warned.gut = true;
      this.hud.showToast('That one was wet. Easy on the farts.', 3);
    } else if (this.warned.gut && this.gut.pressure < 0.4) {
      this.warned.gut = false;
    }

    const cam = this.rig.camera.position;
    const tx = level.toiletPosition.x - cam.x;
    const tz = level.toiletPosition.z - cam.z;
    const tLen = Math.hypot(tx, tz) || 1;
    const pan = (tx * Math.cos(this.rig.yaw) - tz * Math.sin(this.rig.yaw)) / tLen;
    const pathCells = grid.fieldAt(level.toiletField, cell.cx, cell.cy);
    const toiletVolume = pathCells < 0 ? 0 : 0.12 + 0.88 * clamp(1 - pathCells / 12, 0, 1);
    this.audio.update({ dt, fear: this.fear, toiletPan: pan, toiletVolume });

    this.hudFrame(dt);

    if (this.state !== 'playing') return;
    if (this.gut.blown) {
      if (this.useDiaper()) this.gut.relieve(0.7);
      else this.lose('pooped', null);
    } else if (this.bladder.full) {
      if (this.useDiaper()) this.bladder.level = 0.5;
      else this.lose('accident', null);
    }
    else if (Math.hypot(pos.x - level.toiletPosition.x, pos.z - level.toiletPosition.z) < WIN_DISTANCE) this.win();
  }

  private updateTransition(dt: number, level: Level): void {
    this.transition += dt;
    const pos = this.player.position;
    if (this.killer) {
      this.rig.faceToward(this.killer.position, pos, dt);
      this.killer.object.rotation.y = Math.atan2(-(pos.x - this.killer.position.x), -(pos.z - this.killer.position.z));
      this.killer.model.animate(this.time, dt, 0, 'chase');
    }
    this.rig.update(dt, pos, level.grid, false, this.state === 'dying' ? 1 : 0);
    const delay = this.lossReason === 'caught' && this.state === 'dying' ? 0.5 : 0;
    const maxFade = this.state === 'dying' && this.lossReason !== 'caught' ? 0.7 : 1;
    this.fade = clamp((this.transition - delay) / (TRANSITION_SECONDS - delay), 0, 1) * maxFade;
    this.fear += ((this.state === 'dying' ? 1 : 0) - this.fear) * damp(3, dt);
    this.farts.update(dt);
    this.hudFrame(dt);

    if (this.transition < TRANSITION_SECONDS) return;
    this.input.releaseLock();
    this.hud.setHudVisible(false);
    if (this.state === 'winning' && this.onSecretFloor) {
      this.state = 'ending';
      this.save.completeTrueEnding();
      this.hud.showOverlay({
        title: 'THE HOLDER.',
        body: TRUE_ENDING + this.rewardHtml(),
        hint: 'CLICK TO KEEP GOING (THE TRIBUTE NEVER ENDS)',
        variant: 'win',
      });
    } else if (this.state === 'winning') {
      this.state = 'won';
      const p = this.progression;
      const verse = this.pagesRead >= SCRIPTURE.length && !this.secretFloorDone ? `<p class="lore shit">${FINAL_VERSE_TOAST}</p>` : '';
      this.hud.showOverlay({
        title: 'SWEET RELIEF.',
        body: `<p>Level ${this.levelIndex + 1} cleared in ${formatTime(this.elapsed)} with your bladder at ${Math.round(this.bladder.level * 100)}%.</p>
               <p>You piss like a racehorse for a full minute. You flush. Somewhere, far off, another toilet gurgles.</p>
               <p class="lore">${WIN_LORE[this.levelIndex % WIN_LORE.length]}</p>
               ${verse}${this.rewardHtml()}`,
        hint: p.pendingPicks > 0 ? 'CLICK TO LEVEL UP' : "CLICK TO GO DEEPER (YOU'LL HAVE TO GO AGAIN)",
        variant: 'win',
      });
    } else {
      this.state = 'lost';
      this.hud.showOverlay({ ...this.lossText(), hint: 'CLICK TO TRY AGAIN · PRESS B TO QUIT TO THE BREAK ROOM', variant: 'lose' });
    }
  }

  private lossText(): { title: string; body: string } {
    switch (this.lossReason) {
      case 'caught':
        return {
          title: 'YOU GOT FUCKING EATEN.',
          body: `<p>The ${this.killer?.def.name ?? 'thing'} got you. You pissed yourself on the way down, but that's the least of your problems now.</p>${LOSS_LORE.caught((this.killer && CREATURE_LORE[this.killer.def.id]) ?? 'something with too many teeth')}`,
        };
      case 'pooped':
        return {
          title: 'YOU SHIT YOURSELF.',
          body: "<p>That wasn't a fart. That was a full load, straight into your khakis.</p><p>The carpet absorbs it. The carpet absorbs everything.</p>" + LOSS_LORE.pooped,
        };
      case 'accident':
        return { title: 'YOU PISSED YOURSELF.', body: '<p>Hot piss runs down both legs and into your shoes.</p><p>The carpet was already damp. Now you know why.</p>' + LOSS_LORE.accident };
    }
  }

  private hudFrame(dt: number): void {
    this.hud.update(dt, {
      bladder: this.bladder.level,
      stamina: this.player.stamina,
      gut: this.gut.pressure,
      boosting: this.gut.boosting,
      elapsed: this.elapsed,
    });
  }

  private useItems(): void {
    for (const item of ITEM_LIST) {
      if (!item.key || !item.use || !this.input.wasPressed(item.key)) continue;
      if (!this.inventory.take(item.id)) {
        this.hud.showToast(`No ${item.name} left.`, 1.5);
        continue;
      }
      item.use({ player: this.player, bladder: this.bladder, gut: this.gut });
      this.audio.blip('use');
      this.hud.showToast(`Used ${item.name}. Hold it...`, 2);
      this.refreshInventory();
    }
  }

  private collectPickups(): void {
    if (!this.pickups) return;
    for (const got of this.pickups.collect(this.player.position)) {
      if (got.kind === 'scripture') {
        const page = SCRIPTURE[this.pagesRead];
        if (!page) continue;
        this.pagesRead++;
        this.pagesThisFloor++;
        this.audio.blip('levelup');
        this.hud.showScripture(`${page.title}  (${this.pagesRead}/${SCRIPTURE.length})`, page.text);
        if (this.pagesRead === SCRIPTURE.length && !this.secretFloorDone) this.hud.showToast(FINAL_VERSE_TOAST, 6);
        continue;
      }
      const item = got.def;
      this.inventory.add(item.id);
      this.audio.blip('pickup');
      this.hud.showToast(`+ ${item.name.toUpperCase()} [${item.keyLabel}]: ${item.description}`, 3.5);
      this.refreshInventory();
    }
  }

  /** Consumes a diaper if one is carried. Returns true if it saved you. */
  private useDiaper(): boolean {
    if (!this.inventory.take('diaper')) return false;
    this.audio.blip('use');
    this.hud.showToast('You let it rip into the diaper. It held. Barely.', 3);
    this.refreshInventory();
    return true;
  }

  private refreshInventory(): void {
    this.hud.setInventory(
      this.inventory.entries().map(({ id, count }) => {
        const d = ITEMS[id];
        return { keyLabel: d.keyLabel, name: d.name, count, color: d.hudColor };
      }),
    );
  }

  private refreshProgress(): void {
    this.hud.setProgress(this.progression.level, this.progression.xp, this.progression.xpToNext);
  }

  private rewardHtml(): string {
    const rows = this.reward.lines.map((l) => `<tr><td>${l.label}</td><td>+${l.xp} XP</td></tr>`).join('');
    const p = this.progression;
    const status = p.pendingPicks > 0 ? '<p><em>LEVEL UP!</em></p>' : `<p>LV ${p.level} — ${p.xp}/${p.xpToNext} XP</p>`;
    const t = this.reward.newToilet;
    const codex = t ? `<p class="codex-new">NEW CODEX ENTRY: <b>${t.name}</b><br/>${t.lore}</p>` : '';
    const f = this.reward.floor;
    const grade = f
      ? `<p class="grade-line">GRADE <b>${f.grade}</b> · SCORE ${f.score} · +${f.toiletPaper} TOILET PAPER</p><p>RUN SCORE ${this.runScore} · ${this.save.toiletPaper} TP IN THE BREAK ROOM</p>`
      : '';
    return `${grade}${codex}<table class="xp-lines">${rows}<tr><td>Total</td><td>+${this.reward.total} XP</td></tr></table>${status}`;
  }

  private openShrine(): void {
    this.shrineUsed = true;
    this.state = 'shrine';
    this.input.releaseLock();
    this.audio.blip('levelup');
    this.hud.showPerkChoice(
      'SHRINE OF URINOS',
      SHRINE_INTRO,
      SHRINE_OFFERS.map((o) => ({ name: o.name, description: o.description, rankLabel: 'BARGAIN' })),
      (i) => this.pickShrine(i),
      'CHOOSE A BARGAIN OR PRESS 1-3',
    );
  }

  private pickShrine(index: number): void {
    const offer = SHRINE_OFFERS[index];
    if (this.state !== 'shrine' || !offer) return;
    this.input.endFrame();
    const message = offer.accept({
      progression: this.progression,
      inventory: this.inventory,
      bladder: this.bladder,
      gut: this.gut,
      rng: this.rng,
    });
    this.stats = this.progression.stats(this.runBase);
    this.player.stats = this.stats;
    this.refreshInventory();
    this.refreshProgress();
    this.state = 'playing';
    this.hud.hideOverlay();
    this.hud.showToast(message, 4);
    this.input.requestLock();
  }

  private showPerkOffer(): void {
    this.perkOffer = this.progression.offer(this.rng);
    if (this.perkOffer.length === 0) {
      this.progression.pendingPicks = 0;
      this.goNext();
      return;
    }
    this.state = 'levelup';
    this.audio.blip('levelup');
    const level = this.progression.level - this.progression.pendingPicks + 1;
    this.hud.showPerkChoice(
      'LEVEL UP!',
      `You are now level ${level}. ${LEVEL_UP_LORE}`,
      this.perkOffer.map((perk) => {
        const rank = this.progression.rank(perk);
        return { name: perk.name, description: perk.description, rankLabel: `RANK ${rank + 1}/${perk.maxRank}` };
      }),
      (i) => this.pickPerk(i),
    );
  }

  private pickPerk(index: number): void {
    const perk = this.perkOffer[index];
    if (this.state !== 'levelup' || !perk) return;
    this.input.endFrame();
    this.progression.choose(perk);
    if (this.progression.pendingPicks > 0) this.showPerkOffer();
    else this.goNext();
  }

  private win(): void {
    const lines: XpLine[] = [
      this.onSecretFloor
        ? { label: 'Survived the Twin Thrones', xp: 250 }
        : { label: `Floor ${this.levelIndex + 1} cleared`, xp: 60 + 15 * this.levelIndex },
      { label: `Piss room left (${Math.round((1 - this.bladder.level) * 100)}%)`, xp: Math.round((1 - this.bladder.level) * 100) },
    ];
    if (!this.spotted) lines.push({ label: 'Never got spotted', xp: 40 });
    if (this.pagesThisFloor > 0) lines.push({ label: 'Read the holy scripture', xp: 25 * this.pagesThisFloor });
    if (this.shrineFound) lines.push({ label: 'Found the secret shrine', xp: 50 });
    const total = lines.reduce((sum, l) => sum + l.xp, 0);
    const toilet = this.level?.toiletType;
    const newToilet = toilet && this.save.unlockToilet(toilet.id) ? toilet : null;
    this.save.recordFloor(this.levelIndex + 1);
    const floor = scoreFloor({
      floorIndex: this.levelIndex,
      bladder: this.bladder.level,
      spotted: this.spotted,
      multiplier: curseMultiplier(this.activeCurses),
      secret: this.onSecretFloor,
    });
    this.runScore += floor.score;
    this.save.addToiletPaper(floor.toiletPaper);
    this.save.recordScore(this.runScore);
    this.reward = { lines, total, newToilet, floor };
    this.progression.addXp(total);
    this.refreshProgress();
    this.state = 'winning';
    this.transition = 0;
    this.fadeColor.copy(FADE_WIN);
    this.audio.flush();
  }

  private lose(reason: LossReason, killer: Creature | null): void {
    if (this.state !== 'playing') return;
    this.state = 'dying';
    this.transition = 0;
    this.lossReason = reason;
    this.killer = killer;
    this.fadeColor.copy(reason === 'caught' ? FADE_CAUGHT : reason === 'pooped' ? FADE_POOPED : FADE_ACCIDENT);
    if (reason === 'caught') this.audio.sting();
    else if (reason === 'pooped') this.audio.squelch();
    else this.audio.trickle();
  }
}
