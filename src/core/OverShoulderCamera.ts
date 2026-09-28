import * as THREE from 'three';
import { CAMERA, RENDER, WALL_HEIGHT } from '../config';
import { clamp, damp, lerp } from '../utils/math';
import type { Grid } from '../world/Grid';

const _pivot = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _right = new THREE.Vector3();
const _shoulder = new THREE.Vector3();
const _probe = new THREE.Vector3();
const _look = new THREE.Vector3();

/** Third-person camera over the player's right shoulder that pulls in to avoid clipping walls. */
export class OverShoulderCamera {
  readonly camera: THREE.PerspectiveCamera;
  yaw = 0;
  pitch = -0.12;
  private distance: number = CAMERA.distance;
  private fov: number = RENDER.fov;
  private shake = 0;

  constructor() {
    this.camera = new THREE.PerspectiveCamera(RENDER.fov, 4 / 3, 0.05, 80);
  }

  look(dx: number, dy: number): void {
    this.yaw -= dx * CAMERA.mouseSensitivity;
    this.pitch = clamp(this.pitch - dy * CAMERA.mouseSensitivity, CAMERA.minPitch, CAMERA.maxPitch);
  }

  /** Smoothly rotate to face a world point (used for the "caught" moment). */
  faceToward(target: THREE.Vector3, from: THREE.Vector3, dt: number): void {
    const desired = Math.atan2(-(target.x - from.x), -(target.z - from.z));
    let diff = desired - this.yaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.yaw += diff * damp(6, dt);
    this.pitch += (0.15 - this.pitch) * damp(6, dt);
  }

  /** @returns how far the camera ended up from the shoulder point (small = very close to the player). */
  update(dt: number, target: THREE.Vector3, grid: Grid, sprinting: boolean, fear: number): number {
    _pivot.set(target.x, target.y + CAMERA.pivotHeight, target.z);
    _dir.set(-Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), -Math.cos(this.yaw) * Math.cos(this.pitch));
    _right.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));

    const shoulder = this.cast(grid, _pivot, _right, CAMERA.shoulderOffset);
    _shoulder.copy(_pivot).addScaledVector(_right, shoulder);

    _probe.copy(_dir).negate();
    const wanted = this.cast(grid, _shoulder, _probe, CAMERA.distance);
    this.distance = wanted < this.distance ? wanted : lerp(this.distance, wanted, damp(3, dt));

    const cam = this.camera;
    cam.position.copy(_shoulder).addScaledVector(_probe, this.distance);
    cam.position.y = clamp(cam.position.y, 0.2, WALL_HEIGHT - 0.15);

    this.shake = lerp(this.shake, fear, damp(4, dt));
    const t = performance.now() / 1000;
    const jitter = this.shake * 0.012;
    _look.copy(cam.position).add(_dir);
    _look.x += Math.sin(t * 31) * jitter;
    _look.y += Math.sin(t * 27 + 1) * jitter;
    cam.lookAt(_look);

    this.fov = lerp(this.fov, RENDER.fov + (sprinting ? 8 : 0), damp(5, dt));
    if (Math.abs(cam.fov - this.fov) > 0.01) {
      cam.fov = this.fov;
      cam.updateProjectionMatrix();
    }
    return this.distance;
  }

  private cast(grid: Grid, origin: THREE.Vector3, dir: THREE.Vector3, max: number): number {
    const margin = 0.2;
    const step = 0.05;
    for (let t = step; t <= max; t += step) {
      const x = origin.x + dir.x * t;
      const y = origin.y + dir.y * t;
      const z = origin.z + dir.z * t;
      const blocked =
        y < 0.15 ||
        y > WALL_HEIGHT - 0.1 ||
        grid.isWallAt(x + margin, z) ||
        grid.isWallAt(x - margin, z) ||
        grid.isWallAt(x, z + margin) ||
        grid.isWallAt(x, z - margin);
      if (blocked) return Math.max(0, t - step);
    }
    return max;
  }
}
