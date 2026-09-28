import * as THREE from 'three';

export type LightFn = (sample: THREE.Vector3, normal: THREE.Vector3) => [number, number, number];

const _p = new THREE.Vector3();
const _center = new THREE.Vector3();
const _sample = new THREE.Vector3();
const _cross = new THREE.Vector3();

/**
 * Accumulates subdivided quads into one BufferGeometry and bakes per-vertex
 * lighting into vertex colors (Gouraud-style, like PS1 games did).
 */
export class GeometryBuilder {
  private positions: number[] = [];
  private normals: number[] = [];
  private uvs: number[] = [];
  private colors: number[] = [];
  private indices: number[] = [];

  constructor(private light: LightFn) {}

  /**
   * @param origin one corner of the quad
   * @param uEdge full edge vector from origin along the first axis
   * @param vEdge full edge vector from origin along the second axis
   * @param uv maps a world position to texture coordinates
   */
  addQuad(
    origin: THREE.Vector3,
    uEdge: THREE.Vector3,
    vEdge: THREE.Vector3,
    normal: THREE.Vector3,
    segU: number,
    segV: number,
    uv: (p: THREE.Vector3) => [number, number],
  ): void {
    const base = this.positions.length / 3;
    _center.copy(origin).addScaledVector(uEdge, 0.5).addScaledVector(vEdge, 0.5);
    for (let j = 0; j <= segV; j++) {
      for (let i = 0; i <= segU; i++) {
        _p.copy(origin)
          .addScaledVector(uEdge, i / segU)
          .addScaledVector(vEdge, j / segV);
        this.positions.push(_p.x, _p.y, _p.z);
        this.normals.push(normal.x, normal.y, normal.z);
        const [u, v] = uv(_p);
        this.uvs.push(u, v);
        // Nudge the lighting sample off the surface and toward the quad center so
        // edge vertices don't sample from inside neighboring wall cells.
        _sample.copy(_center).sub(_p).multiplyScalar(0.02).add(_p).addScaledVector(normal, 0.05);
        const [r, g, b] = this.light(_sample, normal);
        this.colors.push(r, g, b);
      }
    }
    const flip = _cross.crossVectors(uEdge, vEdge).dot(normal) < 0;
    const row = segU + 1;
    for (let j = 0; j < segV; j++) {
      for (let i = 0; i < segU; i++) {
        const a = base + j * row + i;
        const b = a + 1;
        const c = a + row + 1;
        const d = a + row;
        if (flip) this.indices.push(a, c, b, a, d, c);
        else this.indices.push(a, b, c, a, c, d);
      }
    }
  }

  get isEmpty(): boolean {
    return this.indices.length === 0;
  }

  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.normals, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uvs, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    g.setIndex(this.indices);
    g.computeBoundingSphere();
    return g;
  }
}
