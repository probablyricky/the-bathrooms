import type { Rng } from '../utils/rng';
import { FLOOR, Grid, WALL } from './Grid';

export interface MazeOptions {
  width: number;
  height: number;
  roomCount: number;
  loopChance: number;
  rng: Rng;
}

/**
 * Backrooms-style layout: a perfect maze (recursive backtracker) with extra
 * loops punched through and a few open "office" rooms with pillars.
 */
export function generateMaze(opts: MazeOptions): Grid {
  const width = opts.width | 1;
  const height = opts.height | 1;
  const { rng } = opts;
  const grid = new Grid(width, height);

  carvePerfectMaze(grid, rng);
  addLoops(grid, opts.loopChance, rng);
  for (let i = 0; i < opts.roomCount; i++) carveRoom(grid, rng);

  return grid;
}

function carvePerfectMaze(grid: Grid, rng: Rng): void {
  const steps = [
    [2, 0],
    [-2, 0],
    [0, 2],
    [0, -2],
  ];
  const stack: [number, number][] = [[1, 1]];
  grid.set(1, 1, FLOOR);
  while (stack.length > 0) {
    const [cx, cy] = stack[stack.length - 1];
    const options = steps.filter(([dx, dy]) => {
      const nx = cx + dx;
      const ny = cy + dy;
      return nx > 0 && ny > 0 && nx < grid.width - 1 && ny < grid.height - 1 && grid.isWall(nx, ny);
    });
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const [dx, dy] = rng.pick(options);
    grid.set(cx + dx / 2, cy + dy / 2, FLOOR);
    grid.set(cx + dx, cy + dy, FLOOR);
    stack.push([cx + dx, cy + dy]);
  }
}

function addLoops(grid: Grid, chance: number, rng: Rng): void {
  for (let cy = 1; cy < grid.height - 1; cy++) {
    for (let cx = 1; cx < grid.width - 1; cx++) {
      if (!grid.isWall(cx, cy)) continue;
      const horizontal = !grid.isWall(cx - 1, cy) && !grid.isWall(cx + 1, cy) && grid.isWall(cx, cy - 1) && grid.isWall(cx, cy + 1);
      const vertical = !grid.isWall(cx, cy - 1) && !grid.isWall(cx, cy + 1) && grid.isWall(cx - 1, cy) && grid.isWall(cx + 1, cy);
      if ((horizontal || vertical) && rng.chance(chance)) grid.set(cx, cy, FLOOR);
    }
  }
}

function carveRoom(grid: Grid, rng: Rng): void {
  const rw = rng.int(3, 6);
  const rh = rng.int(3, 6);
  if (rw + 2 >= grid.width || rh + 2 >= grid.height) return;
  const rx = rng.int(1, grid.width - 1 - rw);
  const ry = rng.int(1, grid.height - 1 - rh);
  for (let y = ry; y < ry + rh; y++) {
    for (let x = rx; x < rx + rw; x++) grid.set(x, y, FLOOR);
  }
  // Isolated pillars (never adjacent to each other, so the room stays connected).
  for (let y = ry + 1; y < ry + rh - 1; y += 2) {
    for (let x = rx + 1; x < rx + rw - 1; x += 2) {
      if (rng.chance(0.5)) grid.set(x, y, WALL);
    }
  }
}
