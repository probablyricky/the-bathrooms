import * as THREE from 'three';
import { PLAYER } from '../config';
import type { Input } from '../core/Input';
import { clamp, damp, smoothstep, turnToward, yawFromDir } from '../utils/math';
import { baseStats, type PlayerStats } from '../rpg/Stats';
import type { Grid } from '../world/Grid';
import { buildPlayerModel, type HumanoidRig } from './models';

export interface PlayerFrame {
  moving: boolean;
  sprinting: boolean;
  /** 0 = silent, 1 = walking, 2 = sprinting, 3 = farting. Creatures use this for hearing. */
  noise: number;
  /** True on the frame a foot hits the ground. */
  footstep: boolean;
}

export class Player {
  readonly rig: HumanoidRig;
  readonly velocity = new THREE.Vector3();
  stamina = 1;
  stats: PlayerStats = baseStats();
  private energized = 0;
  private exhausted = false;
  private facing = 0;
  private stridePhase = 0;
  private time = 0;

  constructor() {
    this.rig = buildPlayerModel();
  }

  get object(): THREE.Group {
    return this.rig.root;
  }

  get position(): THREE.Vector3 {
    return this.rig.root.position;
  }

  reset(position: THREE.Vector3, yaw: number): void {
    this.position.copy(position);
    this.velocity.set(0, 0, 0);
    this.stamina = 1;
    this.energized = 0;
    this.exhausted = false;
    this.facing = yaw;
    this.rig.root.rotation.y = yaw;
  }

  update(dt: number, input: Input, cameraYaw: number, grid: Grid, urgency: number, speedMultiplier = 1): PlayerFrame {
    this.time += dt;
    const forward = input.axis('forward');
    const strafe = input.axis('strafe');
    const fx = -Math.sin(cameraYaw);
    const fz = -Math.cos(cameraYaw);
    const rx = Math.cos(cameraYaw);
    const rz = -Math.sin(cameraYaw);
    let wx = fx * forward + rx * strafe;
    let wz = fz * forward + rz * strafe;
    const wishLen = Math.hypot(wx, wz);
    const moving = wishLen > 0.01;
    if (moving) {
      wx /= wishLen;
      wz /= wishLen;
    }

    if (this.stamina <= 0) this.exhausted = true;
    if (this.exhausted && this.stamina > 0.35) this.exhausted = false;
    const sprinting = moving && input.sprint && !this.exhausted;
    this.energized = Math.max(0, this.energized - dt);
    const drain = this.energized > 0 ? 0 : PLAYER.staminaDrain * this.stats.staminaDrain;
    this.stamina = clamp(this.stamina + (sprinting ? -drain : PLAYER.staminaRegen * this.stats.staminaRegen) * dt, 0, 1);

    let speed = sprinting ? PLAYER.sprintSpeed : PLAYER.walkSpeed;
    speed *= 1 - PLAYER.urgencySlowdown * smoothstep(0.75, 1, urgency);
    speed *= speedMultiplier * this.stats.moveSpeed;
    const k = damp(PLAYER.accel, dt);
    this.velocity.x += (wx * speed * (moving ? 1 : 0) - this.velocity.x) * k;
    this.velocity.z += (wz * speed * (moving ? 1 : 0) - this.velocity.z) * k;

    this.position.x += this.velocity.x * dt;
    this.position.z += this.velocity.z * dt;
    grid.resolveCircle(this.position, PLAYER.radius);

    if (moving) this.facing = turnToward(this.facing, yawFromDir(wx, wz), PLAYER.turnRate * dt);
    this.rig.root.rotation.y = this.facing;

    const groundSpeed = Math.hypot(this.velocity.x, this.velocity.z);
    const footstep = this.animate(dt, groundSpeed, urgency);
    return { moving, sprinting, noise: !moving ? 0 : sprinting ? 2 : 1, footstep };
  }

  /** Full stamina and no stamina drain for `seconds`. */
  energize(seconds: number): void {
    this.stamina = 1;
    this.exhausted = false;
    this.energized = seconds;
  }

  get isEnergized(): boolean {
    return this.energized > 0;
  }

  setVisible(v: boolean): void {
    this.rig.root.visible = v;
  }

  /** Procedural walk cycle plus the "pee dance" as urgency climbs. Returns true on footfall. */
  private animate(dt: number, speed: number, urgency: number): boolean {
    const { torso, head, armL, armR, legL, legR, body } = this.rig;
    const amount = clamp(speed / PLAYER.walkSpeed, 0, 1.6);
    const before = Math.sin(this.stridePhase);
    this.stridePhase += dt * (4 + speed * 1.9);
    const s = Math.sin(this.stridePhase);
    const footstep = amount > 0.2 && Math.sign(before) !== Math.sign(s);

    const u = smoothstep(0.6, 1, urgency);
    const swing = 0.65 * amount;
    legL.rotation.x = s * swing;
    legR.rotation.x = -s * swing;
    legL.rotation.z = -0.12 * u;
    legR.rotation.z = 0.12 * u;

    // Arms swing while walking but pull in to "hold it" when desperate.
    armL.rotation.x = -s * swing * (1 - u) + 0.55 * u;
    armR.rotation.x = s * swing * (1 - u) + 0.55 * u;
    armL.rotation.z = -0.35 * u;
    armR.rotation.z = 0.35 * u;

    torso.rotation.x = -0.08 * amount - 0.28 * u;
    head.rotation.x = 0.2 * u;
    body.position.y = Math.abs(Math.cos(this.stridePhase)) * 0.05 * amount;

    const idle = 1 - clamp(amount * 2, 0, 1);
    body.position.x = Math.sin(this.time * 9) * 0.05 * u * idle;
    body.rotation.z = Math.sin(this.time * 9) * 0.06 * u * idle;
    return footstep;
  }
}
