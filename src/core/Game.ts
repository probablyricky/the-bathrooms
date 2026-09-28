import * as THREE from 'three';
import { AudioSystem } from '../audio/AudioSystem';
import { BLADDER, CAMERA, PLAYER, RENDER, getLevelDef } from '../config';
import { Creature, type CreatureContext } from '../entities/Creature';
import { CREATURE_TYPES } from '../entities/creatureTypes';
import { FartClouds } from '../entities/FartClouds';
import { Player } from '../entities/Player';
import { PS1Renderer } from '../render/PS1Renderer';
import { createTextures, type TextureLibrary } from '../render/textures';
import { Bladder } from '../systems/Bladder';
import { Gut } from '../systems/Gut';
import { HUD, formatTime } from '../ui/HUD';
import { clamp, damp } from '../utils/math';
import { Rng, hashSeed } from '../utils/rng';
import { Level } from '../world/Level';
import { Input } from './Input';
import { OverShoulderCamera } from './OverShoulderCamera';

type GameState = 'title' | 'playing' | 'paused' | 'dying' | 'winning' | 'won' | 'lost';
type LossReason = 'accident' | 'caught' | 'pooped';

const WIN_DISTANCE = 1.2;
const TRANSITION_SECONDS = 1.8;
const FADE_ACCIDENT = new THREE.Color(0.85, 0.72, 0.12);
const FADE_CAUGHT = new THREE.Color(0, 0, 0);
const FADE_WIN = new THREE.Color(1, 1, 1);
const FADE_POOPED = new THREE.Color(0.36, 0.22, 0.07);

const TITLE_BODY = `
  <p>You no-clipped out of reality into the endless yellow halls.<br/>
  Worse: you <em>really</em>, <em>really</em> need to go.</p>
  <p>Find the toilet before your bladder gives out. Follow the <b>WC</b> arrows
  and the drip of running water. Don't let <i>them</i> catch you.</p>
  <table class="controls">
    <tr><td>WASD / ↑↓</td><td>move</td></tr>
    <tr><td>MOUSE / ←→</td><td>look / turn</td></tr>
    <tr><td>SHIFT</td><td>sprint (jostles the bladder)</td></tr>
    <tr><td>F</td><td>fart boost (don't overdo it)</td></tr>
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
    this.scene.fog = new THREE.Fog(RENDER.fogColor, RENDER.fogNear, RENDER.fogFar);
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
      if ((e.code === 'Enter' || e.code === 'Space') && this.state !== 'playing') this.advance();
    });
    this.input.onLockChange = (locked) => {
      if (locked) this.hadLock = true;
      else if (this.state === 'playing' && this.hadLock) this.pause();
    };
  }

  start(): void {
    this.loadLevel(0, true);
    this.hud.setHudVisible(false);
    this.hud.showOverlay({ title: 'HOLD IT', body: TITLE_BODY, hint: 'CLICK TO START', variant: 'title' });
    requestAnimationFrame(this.frame);
  }

  private resize(): void {
    this.ps1.resize(window.innerWidth, window.innerHeight, this.rig.camera);
  }

  /** Overlay click / Enter: moves the state machine forward. */
  private advance(): void {
    switch (this.state) {
      case 'title':
        this.audio.init();
        this.runSeed = (Date.now() ^ (Math.random() * 0xffffffff)) >>> 0;
        this.levelIndex = 0;
        this.attempt = 0;
        this.beginLevel();
        break;
      case 'paused':
        this.resume();
        break;
      case 'won':
        this.levelIndex++;
        this.attempt = 0;
        this.beginLevel();
        break;
      case 'lost':
        this.attempt++;
        this.beginLevel();
        break;
      default:
        break;
    }
  }

  private beginLevel(): void {
    this.loadLevel(this.levelIndex, false);
    this.state = 'playing';
    this.hud.hideOverlay();
    this.hud.setHudVisible(true);
    this.hud.showToast('You REALLY need to go. Find the toilet.', 4);
    this.input.requestLock();
  }

  private loadLevel(index: number, preview: boolean): void {
    this.level?.dispose();
    for (const c of this.creatures) c.object.removeFromParent();
    this.creatures = [];

    const def = getLevelDef(index);
    const seed = preview ? 0xb0a7 : hashSeed(this.runSeed, index, this.attempt);
    const level = new Level(def, this.textures, seed);
    this.level = level;
    this.rng = new Rng(seed ^ 0x9e3779b9);
    this.scene.add(level.group);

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
    this.hud.setLevel(index, def.name);
  }

  private pause(): void {
    if (this.state !== 'playing') return;
    this.state = 'paused';
    this.hud.showOverlay({ title: 'PAUSED', body: '<p>Your bladder is patient. For now.</p>', hint: 'CLICK TO RESUME', variant: 'pause' });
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

    const farted = this.input.wasPressed('KeyF') && this.gut.tryFart();
    this.gut.update(dt);
    const move = this.player.update(dt, this.input, this.rig.yaw, grid, this.bladder.level, this.gut.speedMultiplier);
    this.bladder.update(dt, move.sprinting);
    if (move.footstep) this.audio.footstep(move.sprinting);
    if (farted) {
      this.farts.emit(this.player.position, this.player.object.rotation.y, this.gut.blown ? 14 : 6);
      if (!this.gut.blown) this.audio.fart(this.gut.pressure > 0.6 ? 1.4 : 1);
    }
    this.farts.update(dt);

    const pos = this.player.position;
    const cell = grid.cellOf(pos.x, pos.z);
    const key = grid.idx(cell.cx, cell.cy);
    if (key !== this.playerCellKey) {
      this.playerCellKey = key;
      this.playerField = grid.distanceField([cell]);
    }

    const ctx: CreatureContext = {
      dt,
      time: this.time,
      grid,
      rng: this.rng,
      playerPosition: pos,
      playerNoise: farted ? 3 : move.noise,
      playerField: this.playerField,
    };
    let fear = 0;
    for (const c of this.creatures) {
      c.update(ctx);
      const d = c.distanceTo(pos);
      fear = Math.max(fear, clamp(1 - d / 14, 0, 1) * (c.state === 'chase' ? 1 : 0.45));
      if (d < c.def.catchRadius) this.lose('caught', c);
    }
    this.fear += (fear - this.fear) * damp(3, dt);

    const camDist = this.rig.update(dt, pos, grid, move.sprinting || this.gut.boosting, this.fear);
    this.player.setVisible(camDist > 0.45);

    if (!this.warned.urgent && this.bladder.level > 0.75) {
      this.warned.urgent = true;
      this.hud.showToast("It's getting urgent...", 3);
    }
    if (!this.warned.critical && this.bladder.level > 0.92) {
      this.warned.critical = true;
      this.hud.showToast('OH NO OH NO OH NO', 3);
    }
    if (!this.warned.gut && this.gut.pressure > 0.65) {
      this.warned.gut = true;
      this.hud.showToast('That one felt... risky.', 3);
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
    if (this.gut.blown) this.lose('pooped', null);
    else if (this.bladder.full) this.lose('accident', null);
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
    if (this.state === 'winning') {
      this.state = 'won';
      this.hud.showOverlay({
        title: 'RELIEF.',
        body: `<p>Level ${this.levelIndex + 1} cleared in ${formatTime(this.elapsed)} with your bladder at ${Math.round(this.bladder.level * 100)}%.</p>
               <p>You flush. The water keeps running. Somewhere, far off, another toilet drips.</p>`,
        hint: 'CLICK TO GO DEEPER',
        variant: 'win',
      });
    } else {
      this.state = 'lost';
      this.hud.showOverlay({ ...this.lossText(), hint: 'CLICK TO TRY AGAIN', variant: 'lose' });
    }
  }

  private lossText(): { title: string; body: string } {
    switch (this.lossReason) {
      case 'caught':
        return {
          title: 'SOMETHING FOUND YOU.',
          body: `<p>The ${this.killer?.def.name ?? 'thing'} got you. On the bright side, you no longer need the bathroom.</p>`,
        };
      case 'pooped':
        return {
          title: 'YOU POOPED YOUR PANTS.',
          body: '<p>You flew too close to the sun on wings of gas.</p><p>The carpet absorbs it. The carpet absorbs everything.</p>',
        };
      case 'accident':
        return { title: 'YOU HAD AN ACCIDENT.', body: '<p>The carpet was already damp. Nobody will notice. Probably.</p>' };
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

  private win(): void {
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
