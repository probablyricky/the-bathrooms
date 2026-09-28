export const clamp = (v: number, min: number, max: number): number => Math.min(max, Math.max(min, v));

export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

export const smoothstep = (e0: number, e1: number, x: number): number => {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};

/** Frame-rate independent exponential smoothing factor. */
export const damp = (rate: number, dt: number): number => 1 - Math.exp(-rate * dt);

export const wrapAngle = (a: number): number => {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
};

export const turnToward = (current: number, target: number, maxStep: number): number => {
  const diff = wrapAngle(target - current);
  return current + clamp(diff, -maxStep, maxStep);
};

/** Yaw that makes a -Z-facing object/camera look along (dx, dz). */
export const yawFromDir = (dx: number, dz: number): number => Math.atan2(-dx, -dz);
