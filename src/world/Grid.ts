import type * as THREE from 'three';
import { CELL } from '../config';

export const FLOOR = 0;
export const WALL = 1;

export interface Cell {
  cx: number;
  cy: number;
}

export const DIRS: readonly Cell[] = [
  { cx: 1, cy: 0 },
  { cx: -1, cy: 0 },
  { cx: 0, cy: 1 },
  { cx: 0, cy: -1 },
];

/**
 * Tile grid for the maze. Cell (cx, cy) spans x in [cx*CELL, (cx+1)*CELL] and
 * z in [cy*CELL, (cy+1)*CELL]. Anything out of bounds counts as wall.
 */
export class Grid {
  readonly cells: Uint8Array;

  constructor(
    readonly width: number,
    readonly height: number,
  ) {
    this.cells = new Uint8Array(width * height).fill(WALL);
  }

  clone(): Grid {
    const g = new Grid(this.width, this.height);
    g.cells.set(this.cells);
    return g;
  }

  inBounds(cx: number, cy: number): boolean {
    return cx >= 0 && cy >= 0 && cx < this.width && cy < this.height;
  }

  idx(cx: number, cy: number): number {
    return cy * this.width + cx;
  }

  get(cx: number, cy: number): number {
    return this.inBounds(cx, cy) ? this.cells[this.idx(cx, cy)] : WALL;
  }

  set(cx: number, cy: number, value: number): void {
    if (this.inBounds(cx, cy)) this.cells[this.idx(cx, cy)] = value;
  }

  isWall(cx: number, cy: number): boolean {
    return this.get(cx, cy) === WALL;
  }

  isWallAt(x: number, z: number): boolean {
    return this.isWall(Math.floor(x / CELL), Math.floor(z / CELL));
  }

  cellOf(x: number, z: number): Cell {
    return { cx: Math.floor(x / CELL), cy: Math.floor(z / CELL) };
  }

  centerX(cx: number): number {
    return (cx + 0.5) * CELL;
  }

  centerZ(cy: number): number {
    return (cy + 0.5) * CELL;
  }

  floorCells(): Cell[] {
    const out: Cell[] = [];
    for (let cy = 0; cy < this.height; cy++) {
      for (let cx = 0; cx < this.width; cx++) {
        if (!this.isWall(cx, cy)) out.push({ cx, cy });
      }
    }
    return out;
  }

  openNeighbors(cx: number, cy: number): Cell[] {
    return DIRS.filter((d) => !this.isWall(cx + d.cx, cy + d.cy));
  }

  /** BFS step distance from the source cells; -1 means unreachable. */
  distanceField(sources: readonly Cell[]): Int32Array {
    const dist = new Int32Array(this.width * this.height).fill(-1);
    const queue = new Int32Array(this.width * this.height);
    let head = 0;
    let tail = 0;
    for (const s of sources) {
      if (this.isWall(s.cx, s.cy)) continue;
      const i = this.idx(s.cx, s.cy);
      if (dist[i] === 0) continue;
      dist[i] = 0;
      queue[tail++] = i;
    }
    while (head < tail) {
      const i = queue[head++];
      const cx = i % this.width;
      const cy = (i - cx) / this.width;
      for (const d of DIRS) {
        const nx = cx + d.cx;
        const ny = cy + d.cy;
        if (this.isWall(nx, ny)) continue;
        const ni = this.idx(nx, ny);
        if (dist[ni] !== -1) continue;
        dist[ni] = dist[i] + 1;
        queue[tail++] = ni;
      }
    }
    return dist;
  }

  fieldAt(field: Int32Array, cx: number, cy: number): number {
    return this.inBounds(cx, cy) ? field[this.idx(cx, cy)] : -1;
  }

  /** Neighbor cell that moves one step down the distance field, or null. */
  nextStep(field: Int32Array, cx: number, cy: number): Cell | null {
    const here = this.fieldAt(field, cx, cy);
    if (here <= 0) return null;
    let best: Cell | null = null;
    let bestValue = here;
    for (const d of DIRS) {
      const v = this.fieldAt(field, cx + d.cx, cy + d.cy);
      if (v >= 0 && v < bestValue) {
        bestValue = v;
        best = { cx: cx + d.cx, cy: cy + d.cy };
      }
    }
    return best;
  }

  lineOfSight(ax: number, az: number, bx: number, bz: number, step = 0.25): boolean {
    const dx = bx - ax;
    const dz = bz - az;
    const n = Math.ceil(Math.hypot(dx, dz) / step);
    for (let i = 1; i < n; i++) {
      const t = i / n;
      if (this.isWallAt(ax + dx * t, az + dz * t)) return false;
    }
    return true;
  }

  /** Push a circle on the XZ plane out of any wall cells it overlaps. */
  resolveCircle(p: THREE.Vector3, r: number): void {
    for (let iter = 0; iter < 2; iter++) {
      const cx0 = Math.floor((p.x - r) / CELL);
      const cx1 = Math.floor((p.x + r) / CELL);
      const cy0 = Math.floor((p.z - r) / CELL);
      const cy1 = Math.floor((p.z + r) / CELL);
      for (let cy = cy0; cy <= cy1; cy++) {
        for (let cx = cx0; cx <= cx1; cx++) {
          if (!this.isWall(cx, cy)) continue;
          const minX = cx * CELL;
          const minZ = cy * CELL;
          const qx = Math.min(Math.max(p.x, minX), minX + CELL);
          const qz = Math.min(Math.max(p.z, minZ), minZ + CELL);
          const dx = p.x - qx;
          const dz = p.z - qz;
          const d2 = dx * dx + dz * dz;
          if (d2 >= r * r) continue;
          if (d2 > 1e-8) {
            const d = Math.sqrt(d2);
            p.x += (dx / d) * (r - d);
            p.z += (dz / d) * (r - d);
          } else {
            const left = p.x - minX;
            const right = minX + CELL - p.x;
            const top = p.z - minZ;
            const bottom = minZ + CELL - p.z;
            const m = Math.min(left, right, top, bottom);
            if (m === left) p.x = minX - r;
            else if (m === right) p.x = minX + CELL + r;
            else if (m === top) p.z = minZ - r;
            else p.z = minZ + CELL + r;
          }
        }
      }
    }
  }
}
