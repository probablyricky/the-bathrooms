import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CELL, LIGHTING, WALL_HEIGHT, type LevelDef } from '../config';
import { psxBasic, psxUniforms } from '../render/psxMaterial';
import type { TextureLibrary } from '../render/textures';
import { smoothstep, yawFromDir } from '../utils/math';
import { Rng } from '../utils/rng';
import { GeometryBuilder, type LightFn } from './GeometryBuilder';
import { DIRS, WALL, type Cell, type Grid } from './Grid';
import { generateMaze } from './MazeGenerator';
import { buildHolyBeam, buildIdol, buildPaperRoll } from './props';
import { TOILET_TYPES, type ToiletDef } from './toiletTypes';

type Rgb = readonly [number, number, number];

export interface LightSource {
  x: number;
  z: number;
  color: Rgb;
  intensity: number;
}

type Surface = 'wall' | 'floor' | 'ceiling' | 'tileWall' | 'tileFloor' | 'secretWall';

/** A dead end sealed off by a wall you can walk through. */
export interface Shrine {
  /** Corridor cell in front of the fake wall. */
  entrance: Cell;
  /** The hidden room: floor for the player, wall for creatures. */
  room: Cell;
  /** Direction from entrance to room. */
  dir: Cell;
}

const SHRINE_LIGHT: Rgb = [1.2, 0.85, 0.25];

interface Flicker {
  material: THREE.MeshBasicMaterial;
  timer: number;
  on: boolean;
}

const PANEL_ON = new THREE.Color(0xfff6d8);
const PANEL_OFF = new THREE.Color(0x4a463a);

/**
 * One procedurally generated floor of the Bathrooms: maze layout, baked-lit
 * geometry, light panels, the goal toilet, and helper distance fields.
 */
export class Level {
  readonly group = new THREE.Group();
  readonly grid: Grid;
  readonly spawnCell: Cell;
  readonly spawn: THREE.Vector3;
  readonly spawnYaw: number;
  readonly toiletCell: Cell;
  readonly toiletPosition: THREE.Vector3;
  /** BFS distance (in cells) from every cell to the toilet. */
  readonly toiletField: Int32Array;
  /** BFS distance (in cells) from every cell to the spawn. */
  readonly spawnField: Int32Array;
  /** Shortest walkable route from spawn to toilet, in meters. */
  readonly optimalPathLength: number;
  readonly shrine: Shrine | null;
  /** Same layout as `grid`, but secret passages stay solid. Creatures use this. */
  readonly creatureGrid: Grid;

  private lightsByCell = new Map<number, LightSource[]>();
  private flickers: Flicker[] = [];
  private rng: Rng;
  private brownoutTimer: number;
  private brownoutLeft = 0;

  constructor(
    readonly def: LevelDef,
    textures: TextureLibrary,
    seed: number,
    readonly toiletType: ToiletDef = TOILET_TYPES.porcelain,
    withShrine = false,
  ) {
    this.rng = new Rng(seed);
    const rng = this.rng;
    this.grid = generateMaze({ ...def, rng });
    const grid = this.grid;

    // Goal: the dead end farthest from a random cell; spawn: farthest from the goal.
    const floors = grid.floorCells();
    const probe = grid.distanceField([rng.pick(floors)]);
    let toilet = floors[0];
    let best = -1;
    for (const c of floors) {
      const d = probe[grid.idx(c.cx, c.cy)];
      const deadEnd = grid.openNeighbors(c.cx, c.cy).length === 1;
      if (deadEnd && d > best) {
        best = d;
        toilet = c;
      }
    }
    this.toiletCell = toilet;
    this.toiletField = grid.distanceField([toilet]);

    let spawn = floors[0];
    best = -1;
    for (const c of floors) {
      const d = this.toiletField[grid.idx(c.cx, c.cy)];
      if (d > best) {
        best = d;
        spawn = c;
      }
    }
    this.spawnCell = spawn;
    this.spawnField = grid.distanceField([spawn]);
    this.optimalPathLength = best * CELL;
    this.spawn = new THREE.Vector3(grid.centerX(spawn.cx), 0, grid.centerZ(spawn.cy));
    const out = rng.pick(grid.openNeighbors(spawn.cx, spawn.cy));
    this.spawnYaw = yawFromDir(out.cx, out.cy);

    const toiletOpen = grid.openNeighbors(toilet.cx, toilet.cy)[0] ?? DIRS[0];
    this.toiletPosition = new THREE.Vector3(
      grid.centerX(toilet.cx) - toiletOpen.cx * (CELL / 2 - 0.45),
      0,
      grid.centerZ(toilet.cy) - toiletOpen.cy * (CELL / 2 - 0.45),
    );

    this.creatureGrid = grid.clone();
    this.shrine = withShrine ? this.carveShrine() : null;
    if (this.shrine) {
      const { room } = this.shrine;
      this.addLight(room.cx, room.cy, { x: grid.centerX(room.cx), z: grid.centerZ(room.cy), color: SHRINE_LIGHT, intensity: 1.4 });
      this.creatureGrid.set(room.cx, room.cy, WALL);
    }

    this.placeLights(textures);
    this.buildSurfaces(textures);
    this.placeToilet(toiletOpen);
    if (this.shrine) this.placeIdol(this.shrine);
    this.placeArrows(textures);

    this.brownoutTimer = rng.range(12, 30);
  }

  isToiletCell(cx: number, cy: number): boolean {
    return cx === this.toiletCell.cx && cy === this.toiletCell.cy;
  }

  isShrineCell(cx: number, cy: number): boolean {
    const s = this.shrine;
    return !!s && cx === s.room.cx && cy === s.room.cy;
  }

  /** Where the idol's offering spot (e.g. a scripture page) goes. */
  shrineOfferingPoint(): THREE.Vector3 | null {
    const s = this.shrine;
    if (!s) return null;
    return new THREE.Vector3(this.grid.centerX(s.room.cx) - s.dir.cx * 0.5, 0, this.grid.centerZ(s.room.cy) - s.dir.cy * 0.5);
  }

  /** Picks a reachable dead end to hide behind a fake wall. */
  private carveShrine(): Shrine | null {
    const { grid } = this;
    const options: Shrine[] = [];
    for (const room of grid.floorCells()) {
      const open = grid.openNeighbors(room.cx, room.cy);
      if (open.length !== 1) continue;
      if (this.spawnField[grid.idx(room.cx, room.cy)] < 4 || this.isToiletCell(room.cx, room.cy)) continue;
      const out = open[0];
      options.push({ entrance: { cx: room.cx + out.cx, cy: room.cy + out.cy }, room, dir: { cx: -out.cx, cy: -out.cy } });
    }
    return options.length > 0 ? this.rng.pick(options) : null;
  }

  /** The wall face between the shrine entrance and room is fake: rendered, but not solid. */
  private isFakeWallFace(c: Cell, d: Cell): boolean {
    const s = this.shrine;
    if (!s) return false;
    const fromEntrance = c.cx === s.entrance.cx && c.cy === s.entrance.cy && d.cx === s.dir.cx && d.cy === s.dir.cy;
    const fromRoom = c.cx === s.room.cx && c.cy === s.room.cy && d.cx === -s.dir.cx && d.cy === -s.dir.cy;
    return fromEntrance || fromRoom;
  }

  /** Cells suitable for spawning creatures: far from the player and not camping the toilet. */
  creatureSpawnCells(count: number, rng: Rng): Cell[] {
    const maxSpawnDist = Math.max(...this.spawnField);
    const minDist = Math.min(8, Math.floor(maxSpawnDist * 0.4));
    const candidates = this.grid.floorCells().filter((c) => {
      const i = this.grid.idx(c.cx, c.cy);
      return this.spawnField[i] >= minDist && this.toiletField[i] >= 2 && !this.isShrineCell(c.cx, c.cy);
    });
    const picked: Cell[] = [];
    for (let i = 0; i < count && candidates.length > 0; i++) {
      const k = Math.floor(rng.next() * candidates.length);
      picked.push(candidates[k]);
      candidates.splice(k, 1);
    }
    return picked;
  }

  update(dt: number): void {
    for (const f of this.flickers) {
      f.timer -= dt;
      if (f.timer <= 0) {
        f.on = !f.on;
        f.timer = f.on ? this.rng.range(0.05, 1.6) : this.rng.range(0.03, 0.3);
        f.material.color.copy(f.on ? PANEL_ON : PANEL_OFF);
      }
    }

    this.brownoutTimer -= dt;
    if (this.brownoutTimer <= 0) {
      this.brownoutLeft = this.rng.range(0.25, 0.8);
      this.brownoutTimer = this.rng.range(18, 45);
    }
    if (this.brownoutLeft > 0) {
      this.brownoutLeft -= dt;
      psxUniforms.uBrightness.value = this.rng.chance(0.5) ? 0.45 : 0.75;
    } else {
      psxUniforms.uBrightness.value = 0.985 + this.rng.next() * 0.015;
    }
  }

  dispose(): void {
    this.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        const mats: THREE.Material[] = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) m.dispose();
      }
    });
    this.group.removeFromParent();
    psxUniforms.uBrightness.value = 1;
  }

  private addLight(cx: number, cy: number, light: LightSource): void {
    const key = this.grid.idx(cx, cy);
    const list = this.lightsByCell.get(key);
    if (list) list.push(light);
    else this.lightsByCell.set(key, [light]);
  }

  private placeLights(textures: TextureLibrary): void {
    const { grid, rng } = this;
    const onGeoms: THREE.BufferGeometry[] = [];
    const offGeoms: THREE.BufferGeometry[] = [];
    const panelGeom = new THREE.BoxGeometry(1.4, 0.06, 0.7);

    for (const c of grid.floorCells()) {
      const x = grid.centerX(c.cx);
      const z = grid.centerZ(c.cy);
      if (this.isShrineCell(c.cx, c.cy)) continue;
      if (this.isToiletCell(c.cx, c.cy)) {
        this.addLight(c.cx, c.cy, { x, z, color: LIGHTING.toiletColor, intensity: 1.3 });
      } else if (!rng.chance(this.def.lightDensity)) {
        continue;
      }
      const roll = rng.next();
      const kind = this.isToiletCell(c.cx, c.cy) ? 'on' : roll < 0.08 ? 'dead' : roll < 0.15 ? 'flicker' : 'on';
      const g = panelGeom.clone();
      if (rng.chance(0.5)) g.rotateY(Math.PI / 2);
      g.translate(x, WALL_HEIGHT - 0.03, z);

      if (kind === 'dead') {
        offGeoms.push(g);
        continue;
      }
      if (!this.isToiletCell(c.cx, c.cy)) {
        this.addLight(c.cx, c.cy, { x, z, color: LIGHTING.panelColor, intensity: kind === 'flicker' ? 0.7 : 1 });
      }
      if (kind === 'flicker') {
        const material = psxBasic({ map: textures.panel, color: PANEL_ON.clone() }, { worldLight: true });
        this.group.add(new THREE.Mesh(g, material));
        this.flickers.push({ material, timer: rng.range(0, 2), on: true });
      } else {
        onGeoms.push(g);
      }
    }
    panelGeom.dispose();

    if (onGeoms.length > 0) {
      const merged = mergeGeometries(onGeoms);
      this.group.add(new THREE.Mesh(merged, psxBasic({ map: textures.panel, color: PANEL_ON }, { worldLight: true })));
    }
    if (offGeoms.length > 0) {
      const merged = mergeGeometries(offGeoms);
      this.group.add(new THREE.Mesh(merged, psxBasic({ map: textures.panel, color: PANEL_OFF }, { worldLight: true })));
    }
    for (const g of [...onGeoms, ...offGeoms]) g.dispose();
  }

  private readonly lightAt: LightFn = (p, n) => {
    const { grid } = this;
    let r = LIGHTING.ambient[0];
    let g = LIGHTING.ambient[1];
    let b = LIGHTING.ambient[2];
    const pcx = Math.floor(p.x / CELL);
    const pcy = Math.floor(p.z / CELL);
    const R = LIGHTING.radius;
    const reach = Math.ceil(R / CELL);
    const ly = WALL_HEIGHT - 0.1;
    for (let dy = -reach; dy <= reach; dy++) {
      for (let dx = -reach; dx <= reach; dx++) {
        if (!grid.inBounds(pcx + dx, pcy + dy)) continue;
        const list = this.lightsByCell.get(grid.idx(pcx + dx, pcy + dy));
        if (!list) continue;
        for (const L of list) {
          const vx = L.x - p.x;
          const vy = ly - p.y;
          const vz = L.z - p.z;
          const d = Math.hypot(vx, vy, vz);
          if (d > R) continue;
          if (!grid.lineOfSight(p.x, p.z, L.x, L.z)) continue;
          const ndl = Math.max(0, (n.x * vx + n.y * vy + n.z * vz) / Math.max(d, 1e-4));
          const atten = (1 - d / R) ** 2 * (0.3 + 0.7 * ndl) * L.intensity;
          r += L.color[0] * atten;
          g += L.color[1] * atten;
          b += L.color[2] * atten;
        }
      }
    }

    // Cheap ambient occlusion: darken floor/ceiling near walls, and wall bases/tops.
    let ao = 1;
    if (Math.abs(n.y) > 0.5) {
      for (const d of DIRS) if (grid.isWallAt(p.x + d.cx * 0.45, p.z + d.cy * 0.45)) ao *= 0.78;
    } else {
      ao *= 0.7 + 0.3 * smoothstep(0, 0.7, p.y);
      ao *= 1 - 0.15 * smoothstep(2.3, WALL_HEIGHT, p.y);
    }
    ao *= 0.9 + this.rng.next() * 0.1;
    return [Math.min(1.6, r * ao), Math.min(1.6, g * ao), Math.min(1.6, b * ao)];
  };

  private buildSurfaces(textures: TextureLibrary): void {
    const { grid } = this;
    const builders: Record<Surface, GeometryBuilder> = {
      wall: new GeometryBuilder(this.lightAt),
      floor: new GeometryBuilder(this.lightAt),
      ceiling: new GeometryBuilder(this.lightAt),
      tileWall: new GeometryBuilder(this.lightAt),
      tileFloor: new GeometryBuilder(this.lightAt),
      secretWall: new GeometryBuilder(this.lightAt),
    };
    const maps: Record<Surface, THREE.Texture> = {
      wall: textures.wallpaper,
      floor: textures.carpet,
      ceiling: textures.ceiling,
      tileWall: textures.tileWall,
      tileFloor: textures.tileFloor,
      secretWall: textures.wallpaper,
    };

    const up = new THREE.Vector3(0, 1, 0);
    const down = new THREE.Vector3(0, -1, 0);
    const edgeX = new THREE.Vector3(CELL, 0, 0);
    const edgeZ = new THREE.Vector3(0, 0, CELL);
    const edgeY = new THREE.Vector3(0, WALL_HEIGHT, 0);

    for (const c of grid.floorCells()) {
      const x0 = c.cx * CELL;
      const z0 = c.cy * CELL;
      const tiled = this.isToiletCell(c.cx, c.cy) || (this.shrine !== null && c.cx === this.shrine.room.cx && c.cy === this.shrine.room.cy);
      const tileScale = tiled ? 1 : 1.5;

      builders[tiled ? 'tileFloor' : 'floor'].addQuad(new THREE.Vector3(x0, 0, z0), edgeX, edgeZ, up, 2, 2, (p) => [
        p.x / tileScale,
        p.z / tileScale,
      ]);
      builders.ceiling.addQuad(new THREE.Vector3(x0, WALL_HEIGHT, z0), edgeX, edgeZ, down, 2, 2, (p) => [p.x / 1.2, p.z / 1.2]);

      for (const d of DIRS) {
        const fake = this.isFakeWallFace(c, d);
        if (!fake && !grid.isWall(c.cx + d.cx, c.cy + d.cy)) continue;
        const origin = new THREE.Vector3(d.cx > 0 ? x0 + CELL : x0, 0, d.cy > 0 ? z0 + CELL : z0);
        const normal = new THREE.Vector3(-d.cx, 0, -d.cy);
        const alongZ = d.cx !== 0;
        const surface: Surface = fake ? 'secretWall' : tiled ? 'tileWall' : 'wall';
        builders[surface].addQuad(origin, alongZ ? edgeZ : edgeX, edgeY, normal, 2, 2, (p) =>
          tiled ? [(alongZ ? p.z : p.x) / 1, p.y / 1] : [(alongZ ? p.z : p.x) / 1.5, p.y / WALL_HEIGHT],
        );
      }
    }

    for (const key of Object.keys(builders) as Surface[]) {
      const b = builders[key];
      if (b.isEmpty) continue;
      const tint = key === 'secretWall' ? 0xffe088 : 0xffffff;
      const material = psxBasic({ map: maps[key], vertexColors: true, color: tint }, { worldLight: true });
      this.group.add(new THREE.Mesh(b.build(), material));
    }
  }

  private placeToilet(open: Cell): void {
    const toilet = this.toiletType.build();
    toilet.add(buildHolyBeam(this.toiletType.beamColor));
    toilet.position.copy(this.toiletPosition);
    toilet.rotation.y = yawFromDir(open.cx, open.cy);
    this.group.add(toilet);
    if (this.toiletType.id !== 'porcelain' && this.toiletType.id !== 'golden') return;

    const side = { cx: open.cy, cy: open.cx };
    if (this.grid.isWall(this.toiletCell.cx + side.cx, this.toiletCell.cy + side.cy)) {
      const roll = buildPaperRoll();
      roll.position.set(
        this.toiletPosition.x + side.cx * (CELL / 2 - 0.1) + open.cx * 0.4,
        0.75,
        this.toiletPosition.z + side.cy * (CELL / 2 - 0.1) + open.cy * 0.4,
      );
      roll.rotation.y = Math.atan2(-open.cy, open.cx);
      this.group.add(roll);
    }
  }

  private placeIdol(s: Shrine): void {
    const idol = buildIdol();
    idol.position.set(this.grid.centerX(s.room.cx) + s.dir.cx * 0.7, 0, this.grid.centerZ(s.room.cy) + s.dir.cy * 0.7);
    idol.rotation.y = yawFromDir(-s.dir.cx, -s.dir.cy);
    idol.add(buildHolyBeam(0xffd040));
    this.group.add(idol);
  }

  /** Spray-painted "WC" arrows at some junctions, pointing along the shortest route. */
  private placeArrows(textures: TextureLibrary): void {
    const { grid, rng } = this;
    const base = new THREE.PlaneGeometry(1.1, 1.1);
    base.rotateX(-Math.PI / 2);
    const material = psxBasic(
      {
        map: textures.arrow,
        vertexColors: true,
        alphaTest: 0.5,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      },
      { worldLight: true },
    );
    const up = new THREE.Vector3(0, 1, 0);
    for (const c of grid.floorCells()) {
      const isSpawn = c.cx === this.spawnCell.cx && c.cy === this.spawnCell.cy;
      const junction = grid.openNeighbors(c.cx, c.cy).length >= 3;
      if (!isSpawn && !(junction && rng.chance(0.3))) continue;
      const next = grid.nextStep(this.toiletField, c.cx, c.cy);
      if (!next) continue;
      const dx = next.cx - c.cx;
      const dz = next.cy - c.cy;
      const x = grid.centerX(c.cx) + dx * 0.6 + rng.range(-0.2, 0.2);
      const z = grid.centerZ(c.cy) + dz * 0.6 + rng.range(-0.2, 0.2);
      const g = base.clone();
      const [r, gg, b] = this.lightAt(new THREE.Vector3(x, 0.05, z), up);
      const colors = new Float32Array(g.attributes.position.count * 3);
      for (let i = 0; i < colors.length; i += 3) {
        colors[i] = r;
        colors[i + 1] = gg;
        colors[i + 2] = b;
      }
      g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      const mesh = new THREE.Mesh(g, material);
      mesh.position.set(x, 0.01, z);
      mesh.rotation.y = yawFromDir(dx, dz) + rng.range(-0.15, 0.15);
      this.group.add(mesh);
    }
    base.dispose();
  }
}
