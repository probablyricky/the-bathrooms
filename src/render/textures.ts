import * as THREE from 'three';
import { Rng } from '../utils/rng';

/** All textures are generated at PS1-ish resolutions on a canvas, so the game ships no image assets. */
export interface TextureLibrary {
  wallpaper: THREE.Texture;
  carpet: THREE.Texture;
  ceiling: THREE.Texture;
  tileFloor: THREE.Texture;
  tileWall: THREE.Texture;
  panel: THREE.Texture;
  arrow: THREE.Texture;
}

type Ctx = CanvasRenderingContext2D;

function canvas(w: number, h: number): { c: HTMLCanvasElement; ctx: Ctx } {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('2D canvas unavailable');
  return { c, ctx };
}

function toTexture(c: HTMLCanvasElement): THREE.Texture {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestMipmapNearestFilter;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  return t;
}

function grain(ctx: Ctx, w: number, h: number, rng: Rng, amount: number): void {
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (rng.next() - 0.5) * amount;
    d[i] += n;
    d[i + 1] += n;
    d[i + 2] += n * 0.8;
  }
  ctx.putImageData(img, 0, 0);
}

function stains(ctx: Ctx, w: number, h: number, rng: Rng, count: number, color: string): void {
  for (let i = 0; i < count; i++) {
    ctx.fillStyle = color;
    ctx.globalAlpha = rng.range(0.04, 0.12);
    ctx.beginPath();
    ctx.ellipse(rng.range(0, w), rng.range(0, h), rng.range(3, w / 4), rng.range(3, h / 5), rng.range(0, Math.PI), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function wallpaper(rng: Rng): HTMLCanvasElement {
  const w = 64;
  const h = 128;
  const { c, ctx } = canvas(w, h);
  ctx.fillStyle = '#c9b660';
  ctx.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x += 16) {
    ctx.fillStyle = '#b39f4c';
    ctx.fillRect(x, 0, 2, h);
  }
  ctx.fillStyle = '#d9c877';
  for (let y = 6; y < h - 12; y += 12) {
    for (let x = 8; x < w; x += 16) {
      const ox = (y / 12) % 2 === 0 ? 0 : 8;
      ctx.fillRect(x + ox - 1, y - 2, 2, 1);
      ctx.fillRect(x + ox - 2, y - 1, 4, 2);
      ctx.fillRect(x + ox - 1, y + 1, 2, 1);
    }
  }
  stains(ctx, w, h, rng, 10, '#6b5a20');
  ctx.fillStyle = '#6e5e30';
  ctx.fillRect(0, h - 10, w, 10);
  ctx.fillStyle = '#8a7a44';
  ctx.fillRect(0, h - 10, w, 2);
  ctx.fillStyle = '#a8944a';
  ctx.fillRect(0, 0, w, 3);
  grain(ctx, w, h, rng, 18);
  return c;
}

function carpet(rng: Rng): HTMLCanvasElement {
  const s = 64;
  const { c, ctx } = canvas(s, s);
  ctx.fillStyle = '#8a7843';
  ctx.fillRect(0, 0, s, s);
  stains(ctx, s, s, rng, 8, '#4a3e1a');
  grain(ctx, s, s, rng, 44);
  return c;
}

function ceiling(rng: Rng): HTMLCanvasElement {
  const s = 64;
  const { c, ctx } = canvas(s, s);
  ctx.fillStyle = '#d7d0ad';
  ctx.fillRect(0, 0, s, s);
  ctx.fillStyle = '#b9b190';
  for (let i = 0; i < 90; i++) ctx.fillRect(rng.int(0, s - 1), rng.int(0, s - 1), 1, 1);
  ctx.fillStyle = '#9c9474';
  ctx.fillRect(0, 0, s, 1);
  ctx.fillRect(0, 0, 1, s);
  ctx.fillRect(0, s / 2, s, 1);
  ctx.fillRect(s / 2, 0, 1, s);
  stains(ctx, s, s, rng, 3, '#8a6a30');
  grain(ctx, s, s, rng, 10);
  return c;
}

function tiles(rng: Rng, tileSize: number, base: string, grout: string): HTMLCanvasElement {
  const s = 64;
  const { c, ctx } = canvas(s, s);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, s, s);
  ctx.fillStyle = grout;
  for (let i = 0; i < s; i += tileSize) {
    ctx.fillRect(i, 0, 1, s);
    ctx.fillRect(0, i, s, 1);
  }
  stains(ctx, s, s, rng, 4, '#556060');
  grain(ctx, s, s, rng, 12);
  return c;
}

function panel(): HTMLCanvasElement {
  const { c, ctx } = canvas(32, 16);
  ctx.fillStyle = '#fffbe6';
  ctx.fillRect(0, 0, 32, 16);
  ctx.fillStyle = '#efe6c4';
  for (let x = 2; x < 32; x += 4) ctx.fillRect(x, 1, 1, 14);
  ctx.fillStyle = '#9a9278';
  ctx.strokeStyle = '#9a9278';
  ctx.strokeRect(0.5, 0.5, 31, 15);
  return c;
}

function arrow(rng: Rng): HTMLCanvasElement {
  const s = 64;
  const { c, ctx } = canvas(s, s);
  ctx.clearRect(0, 0, s, s);
  ctx.fillStyle = '#5c1c10';
  ctx.beginPath();
  ctx.moveTo(32, 4);
  ctx.lineTo(52, 26);
  ctx.lineTo(39, 26);
  ctx.lineTo(39, 44);
  ctx.lineTo(25, 44);
  ctx.lineTo(25, 26);
  ctx.lineTo(12, 26);
  ctx.closePath();
  ctx.fill();
  ctx.font = 'bold 14px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('WC', 32, 60);
  // Rough, sprayed-on edges.
  const img = ctx.getImageData(0, 0, s, s);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] > 0 && rng.chance(0.18)) d[i + 3] = 0;
    else if (d[i + 3] === 0 && rng.chance(0.01)) {
      d[i] = 0x5c;
      d[i + 1] = 0x1c;
      d[i + 2] = 0x10;
      d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

export function createTextures(seed = 1337): TextureLibrary {
  const rng = new Rng(seed);
  return {
    wallpaper: toTexture(wallpaper(rng)),
    carpet: toTexture(carpet(rng)),
    ceiling: toTexture(ceiling(rng)),
    tileFloor: toTexture(tiles(rng, 16, '#dfe5e6', '#8a9496')),
    tileWall: toTexture(tiles(rng, 8, '#cfdde4', '#8398a2')),
    panel: toTexture(panel()),
    arrow: toTexture(arrow(rng)),
  };
}
