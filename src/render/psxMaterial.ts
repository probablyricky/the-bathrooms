import * as THREE from 'three';
import { RENDER } from '../config';

/** Uniforms shared by every PSX material (same objects, so updating once updates all). */
export const psxUniforms = {
  uSnapRes: { value: new THREE.Vector2(160, 120) },
  uAffine: { value: RENDER.affine },
  uBrightness: { value: 1 },
};

export interface PsxOptions {
  /** Multiply by the global brightness uniform (used by the static world for flicker/brownouts). */
  worldLight?: boolean;
}

const VERTEX_PARS = /* glsl */ `
uniform vec2 uSnapRes;
#ifdef USE_MAP
varying vec3 vAffineUv;
#endif
`;

// Snap clip-space vertices to a coarse screen grid (PS1 had no subpixel precision),
// then pass UV * w so the fragment shader can undo perspective correction.
const VERTEX_SNAP = /* glsl */ `
{
  vec4 snapped = gl_Position;
  snapped.xyz /= snapped.w;
  vec2 halfRes = uSnapRes * 0.5;
  snapped.xy = floor(snapped.xy * halfRes + 0.5) / halfRes;
  snapped.xyz *= gl_Position.w;
  gl_Position = snapped;
}
#ifdef USE_MAP
vAffineUv = vec3(vMapUv * gl_Position.w, gl_Position.w);
#endif
`;

const FRAGMENT_PARS = /* glsl */ `
uniform float uAffine;
uniform float uBrightness;
#ifdef USE_MAP
varying vec3 vAffineUv;
#endif
`;

const FRAGMENT_MAP = /* glsl */ `
#ifdef USE_MAP
  vec2 psxUv = mix(vMapUv, vAffineUv.xy / vAffineUv.z, uAffine);
  diffuseColor *= texture2D(map, psxUv);
#endif
`;

export function applyPsx<T extends THREE.Material>(material: T, opts: PsxOptions = {}): T {
  const worldLight = opts.worldLight ?? false;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uSnapRes = psxUniforms.uSnapRes;
    shader.uniforms.uAffine = psxUniforms.uAffine;
    shader.uniforms.uBrightness = psxUniforms.uBrightness;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${VERTEX_PARS}`)
      .replace('#include <project_vertex>', `#include <project_vertex>\n${VERTEX_SNAP}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${FRAGMENT_PARS}`)
      .replace('#include <map_fragment>', FRAGMENT_MAP)
      .replace(
        '#include <color_fragment>',
        worldLight ? '#include <color_fragment>\ndiffuseColor.rgb *= uBrightness;' : '#include <color_fragment>',
      );
  };
  material.customProgramCacheKey = () => `psx-${worldLight ? 'world' : 'obj'}`;
  return material;
}

export function psxBasic(params: THREE.MeshBasicMaterialParameters, opts?: PsxOptions): THREE.MeshBasicMaterial {
  return applyPsx(new THREE.MeshBasicMaterial(params), opts);
}

export function psxLambert(params: THREE.MeshLambertMaterialParameters, opts?: PsxOptions): THREE.MeshLambertMaterial {
  return applyPsx(new THREE.MeshLambertMaterial({ flatShading: true, ...params }), opts);
}
