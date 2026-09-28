import * as THREE from 'three';
import { RENDER } from '../config';
import { psxUniforms } from './psxMaterial';

export interface PostEffects {
  time: number;
  /** 0..1 bladder urgency: screen wobble + warm tint. */
  urgency: number;
  /** 0..1 creature proximity: desaturation, red push, grain. */
  fear: number;
  /** 0..1 fade toward fadeColor. */
  fade: number;
  fadeColor: THREE.Color;
}

const POST_VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

const POST_FRAGMENT = /* glsl */ `
uniform sampler2D tDiffuse;
uniform vec2 uRes;
uniform float uTime;
uniform float uUrgency;
uniform float uFear;
uniform float uFade;
uniform vec3 uFadeColor;
varying vec2 vUv;

float bayer4(vec2 p) {
  const float m[16] = float[16](0.0, 8.0, 2.0, 10.0, 12.0, 4.0, 14.0, 6.0, 3.0, 11.0, 1.0, 9.0, 15.0, 7.0, 13.0, 5.0);
  ivec2 q = ivec2(mod(p, 4.0));
  return m[q.x + q.y * 4] / 16.0;
}

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
}

void main() {
  vec2 uv = vUv;
  float wob = smoothstep(0.55, 1.0, uUrgency);
  uv.x += sin(uv.y * 11.0 + uTime * 2.7) * 0.006 * wob;
  uv.y += cos(uv.x * 8.0 + uTime * 2.1) * 0.004 * wob;

  vec3 c = texture2D(tDiffuse, uv).rgb;
  c = pow(max(c, vec3(0.0)), vec3(1.0 / 2.2));

  float lum = dot(c, vec3(0.299, 0.587, 0.114));
  c = mix(c, vec3(lum) * vec3(1.15, 0.8, 0.75), uFear * 0.55);
  c = mix(c, c * vec3(1.08, 1.0, 0.75), wob * 0.6);

  vec2 pix = floor(uv * uRes);
  c += (hash(pix + fract(uTime) * 91.0) - 0.5) * 0.12 * uFear;

  vec2 v = vUv - 0.5;
  c *= 1.0 - dot(v, v) * (0.9 + uFear * 1.2);

  // 15-bit color with ordered dithering, like the PS1 framebuffer.
  c += (bayer4(pix) - 0.5) / 31.0;
  c = floor(clamp(c, 0.0, 1.0) * 31.0 + 0.5) / 31.0;

  c = mix(c, uFadeColor, uFade);
  gl_FragColor = vec4(c, 1.0);
}
`;

/**
 * Renders the scene into a tiny render target and upscales it with nearest
 * filtering plus a post pass for dithering / color depth / screen effects.
 */
export class PS1Renderer {
  readonly renderer: THREE.WebGLRenderer;
  private target: THREE.WebGLRenderTarget;
  private postScene = new THREE.Scene();
  private postCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private postMaterial: THREE.ShaderMaterial;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(1);
    this.target = new THREE.WebGLRenderTarget(320, 240, {
      type: THREE.HalfFloatType,
      magFilter: THREE.NearestFilter,
      minFilter: THREE.NearestFilter,
      depthBuffer: true,
    });
    this.postMaterial = new THREE.ShaderMaterial({
      vertexShader: POST_VERTEX,
      fragmentShader: POST_FRAGMENT,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        tDiffuse: { value: this.target.texture },
        uRes: { value: new THREE.Vector2(320, 240) },
        uTime: { value: 0 },
        uUrgency: { value: 0 },
        uFear: { value: 0 },
        uFade: { value: 0 },
        uFadeColor: { value: new THREE.Color() },
      },
    });
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.postMaterial);
    quad.frustumCulled = false;
    this.postScene.add(quad);
  }

  resize(width: number, height: number, camera: THREE.PerspectiveCamera): void {
    this.renderer.setSize(width, height);
    const lowH = RENDER.height;
    const lowW = Math.max(1, Math.round((lowH * width) / Math.max(1, height)));
    this.target.setSize(lowW, lowH);
    (this.postMaterial.uniforms.uRes.value as THREE.Vector2).set(lowW, lowH);
    psxUniforms.uSnapRes.value.set(lowW * RENDER.snapScale, lowH * RENDER.snapScale);
    camera.aspect = width / Math.max(1, height);
    camera.updateProjectionMatrix();
  }

  render(scene: THREE.Scene, camera: THREE.Camera, fx: PostEffects): void {
    const u = this.postMaterial.uniforms;
    u.uTime.value = fx.time;
    u.uUrgency.value = fx.urgency;
    u.uFear.value = fx.fear;
    u.uFade.value = fx.fade;
    (u.uFadeColor.value as THREE.Color).copy(fx.fadeColor);

    this.renderer.setRenderTarget(this.target);
    this.renderer.render(scene, camera);
    this.renderer.setRenderTarget(null);
    this.renderer.render(this.postScene, this.postCamera);
  }
}
