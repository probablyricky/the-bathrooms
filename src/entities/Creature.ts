import * as THREE from 'three';
import { GUT } from '../config';
import { damp, turnToward, yawFromDir } from '../utils/math';
import type { Rng } from '../utils/rng';
import type { Grid } from '../world/Grid';
import type { CreatureDef, CreatureModel } from './creatureTypes';

export type CreatureState = 'wander' | 'idle' | 'chase' | 'search';

export interface CreatureContext {
  dt: number;
  time: number;
  grid: Grid;
  rng: Rng;
  playerPosition: THREE.Vector3;
  playerNoise: number;
  /** Multiplier on hearing range for the current noise (stealth perks). */
  noiseScale: number;
  /** BFS distance field from the player's cell (refreshed by the game). */
  playerField: Int32Array;
}

const WANDER_RADIUS = 12;

/**
 * Data-driven creature with a small state machine:
 * wander -> (see/hear player) -> chase/search -> idle -> wander.
 */
export class Creature {
  readonly model: CreatureModel;
  state: CreatureState = 'wander';
  private heading = 0;
  private speed = 0;
  private field: Int32Array | null = null;
  private goal = new THREE.Vector3();
  private idleTimer = 0;
  private sinceSeen = 0;
  private stuckTimer = 0;
  private stuckAnchor = new THREE.Vector3();

  constructor(
    readonly def: CreatureDef,
    x: number,
    z: number,
    rng: Rng,
  ) {
    this.model = def.buildModel();
    this.model.root.position.set(x, 0, z);
    this.heading = rng.range(-Math.PI, Math.PI);
    this.stuckAnchor.set(x, 0, z);
  }

  get object(): THREE.Group {
    return this.model.root;
  }

  get position(): THREE.Vector3 {
    return this.model.root.position;
  }

  distanceTo(p: THREE.Vector3): number {
    return Math.hypot(p.x - this.position.x, p.z - this.position.z);
  }

  update(ctx: CreatureContext): void {
    const { dt, grid } = ctx;
    const pos = this.position;
    const player = ctx.playerPosition;

    const sees = this.canSee(ctx);
    const dist = this.distanceTo(player);
    const hearRange =
      ctx.playerNoise >= 3
        ? this.def.hearingRange * GUT.hearingMultiplier
        : ctx.playerNoise === 2
          ? this.def.hearingRange
          : ctx.playerNoise === 1
            ? this.def.hearingRange / 3
            : 0;
    const hears = dist < hearRange * ctx.noiseScale;

    if (sees) {
      this.state = 'chase';
      this.sinceSeen = 0;
      this.goal.copy(player);
    } else if (hears && this.state !== 'chase') {
      this.startSearch(grid, player);
    }

    let target: THREE.Vector3 | null = null;
    let desiredSpeed = this.def.walkSpeed;

    switch (this.state) {
      case 'chase': {
        desiredSpeed = this.def.chaseSpeed;
        this.sinceSeen += dt;
        if (sees) {
          target = player;
        } else {
          // Keep tracking by "scent" for a while after losing sight.
          target = this.followField(grid, ctx.playerField) ?? player;
        }
        if (this.sinceSeen > this.def.loseInterestTime) this.startSearch(grid, this.goal);
        break;
      }
      case 'search': {
        desiredSpeed = this.def.walkSpeed * 1.4;
        target = this.fieldTarget(grid);
        if (!target) this.startIdle(ctx);
        break;
      }
      case 'wander': {
        if (!this.field) this.pickWanderGoal(ctx);
        target = this.fieldTarget(grid);
        if (!target) this.startIdle(ctx);
        break;
      }
      case 'idle': {
        desiredSpeed = 0;
        this.idleTimer -= dt;
        this.heading += Math.sin(ctx.time * 0.5) * dt * 0.6;
        if (this.idleTimer <= 0) {
          this.state = 'wander';
          this.field = null;
        }
        break;
      }
    }

    this.speed += ((target ? desiredSpeed : 0) - this.speed) * damp(6, dt);
    if (target) {
      const dx = target.x - pos.x;
      const dz = target.z - pos.z;
      const d = Math.hypot(dx, dz);
      if (d > 0.05) {
        const step = Math.min(d, this.speed * dt);
        pos.x += (dx / d) * step;
        pos.z += (dz / d) * step;
        this.heading = turnToward(this.heading, yawFromDir(dx, dz), 8 * dt);
      }
    }
    grid.resolveCircle(pos, this.def.radius);
    this.object.rotation.y = this.heading;

    this.checkStuck(ctx, target !== null);
    this.model.animate(ctx.time, dt, this.speed, this.state);
  }

  private canSee(ctx: CreatureContext): boolean {
    const p = ctx.playerPosition;
    const dx = p.x - this.position.x;
    const dz = p.z - this.position.z;
    const d = Math.hypot(dx, dz);
    if (d > this.def.sightRange) return false;
    if (d > 3) {
      const fx = -Math.sin(this.heading);
      const fz = -Math.cos(this.heading);
      if ((fx * dx + fz * dz) / d < this.def.fovCos) return false;
    }
    return ctx.grid.lineOfSight(this.position.x, this.position.z, p.x, p.z);
  }

  private startSearch(grid: Grid, where: THREE.Vector3): void {
    this.state = 'search';
    this.goal.copy(where);
    const c = grid.cellOf(where.x, where.z);
    this.field = grid.distanceField([c]);
  }

  private startIdle(ctx: CreatureContext): void {
    this.state = 'idle';
    this.field = null;
    this.idleTimer = ctx.rng.chance(this.def.idleChance) ? ctx.rng.range(2, 6) : 0.3;
  }

  private pickWanderGoal(ctx: CreatureContext): void {
    const { grid, rng } = ctx;
    const here = grid.cellOf(this.position.x, this.position.z);
    for (let attempt = 0; attempt < 30; attempt++) {
      const cx = here.cx + rng.int(-WANDER_RADIUS, WANDER_RADIUS);
      const cy = here.cy + rng.int(-WANDER_RADIUS, WANDER_RADIUS);
      if (grid.isWall(cx, cy)) continue;
      this.goal.set(grid.centerX(cx), 0, grid.centerZ(cy));
      this.field = grid.distanceField([{ cx, cy }]);
      return;
    }
    this.goal.copy(this.position);
    this.field = grid.distanceField([here]);
  }

  /** Next waypoint along this.field, the final goal when in its cell, or null when arrived. */
  private fieldTarget(grid: Grid): THREE.Vector3 | null {
    if (!this.field) return null;
    const next = this.followField(grid, this.field);
    if (next) return next;
    return this.distanceTo(this.goal) > 0.4 ? this.goal : null;
  }

  private readonly waypoint = new THREE.Vector3();

  private followField(grid: Grid, field: Int32Array): THREE.Vector3 | null {
    const c = grid.cellOf(this.position.x, this.position.z);
    const next = grid.nextStep(field, c.cx, c.cy);
    if (!next) return null;
    return this.waypoint.set(grid.centerX(next.cx), 0, grid.centerZ(next.cy));
  }

  private checkStuck(ctx: CreatureContext, moving: boolean): void {
    if (!moving || this.state === 'chase') {
      this.stuckTimer = 0;
      this.stuckAnchor.copy(this.position);
      return;
    }
    this.stuckTimer += ctx.dt;
    if (this.stuckTimer > 2) {
      if (this.position.distanceTo(this.stuckAnchor) < 0.3) this.startIdle(ctx);
      this.stuckTimer = 0;
      this.stuckAnchor.copy(this.position);
    }
  }
}
