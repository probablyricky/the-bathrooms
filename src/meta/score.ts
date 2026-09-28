import { BLADDER } from '../config';
import { clamp } from '../utils/math';

export type Grade = 'S' | 'A' | 'B' | 'C' | 'D';

export interface FloorScore {
  grade: Grade;
  score: number;
  toiletPaper: number;
}

const GRADES: readonly { grade: Grade; min: number; toiletPaper: number }[] = [
  { grade: 'S', min: 0.8, toiletPaper: 8 },
  { grade: 'A', min: 0.62, toiletPaper: 6 },
  { grade: 'B', min: 0.45, toiletPaper: 5 },
  { grade: 'C', min: 0.28, toiletPaper: 4 },
  { grade: 'D', min: -Infinity, toiletPaper: 3 },
];

/** Grades a cleared floor on bladder left and stealth, scaled by depth and active curses. */
export function scoreFloor(opts: { floorIndex: number; bladder: number; spotted: boolean; multiplier: number; secret: boolean }): FloorScore {
  const room = clamp((1 - opts.bladder) / (1 - BLADDER.startLevel), 0, 1);
  const perf = 0.7 * room + (opts.spotted ? 0 : 0.3);
  const tier = GRADES.find((g) => perf >= g.min) ?? GRADES[GRADES.length - 1];
  const depth = opts.secret ? 2 : 1;
  return {
    grade: tier.grade,
    score: Math.round((100 + 25 * opts.floorIndex) * (0.5 + perf) * opts.multiplier * depth),
    toiletPaper: Math.round((tier.toiletPaper + opts.floorIndex) * opts.multiplier * depth),
  };
}
