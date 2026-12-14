import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

export interface GradePost {
  setSize(width: number, height: number): void;
  render(): void;
  updateTime(seconds: number): void;
  dispose(): void;
}

const GradeShader = {
  name: 'DenGradeShader',
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uTime: { value: 0 },
    uResolution: { value: new THREE.Vector2(1, 1) },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;

    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform vec2 uResolution;
    varying vec2 vUv;

    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
    }

    void main() {
      vec3 col = texture2D(tDiffuse, vUv).rgb;
      float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));

      // Split-tone: cool shadows, warm highlights (linear space, pre-tonemap).
      float shadowW = 1.0 - smoothstep(0.0, 0.35, lum);
      float highW = smoothstep(0.25, 1.2, lum);
      col *= mix(vec3(1.0), vec3(0.92, 0.97, 1.10), shadowW * 0.5);
      col *= mix(vec3(1.0), vec3(1.06, 1.0, 0.90), highW * 0.35);

      // Slight saturation lift.
      col = mix(vec3(lum), col, 1.08);

      // Vignette.
      float d = distance(vUv, vec2(0.5));
      col *= 1.0 - smoothstep(0.45, 0.85, d) * 0.45;

      // Animated film grain, strongest in the shadows.
      float grain = hash(vUv * uResolution + fract(uTime) * 61.7) - 0.5;
      col += grain * (0.005 + 0.018 * lum);

      gl_FragColor = vec4(col, 1.0);
    }
  `,
};

/**
 * Post chain for the den: render -> cheap half-res bloom -> custom grade
 * (vignette, grain, split-tone) -> output pass (tone mapping + sRGB last).
 * Runs on the renderer's HalfFloat linear buffers; the OutputPass applies
 * the renderer's ACES tone mapping and colour-space conversion at the end.
 */
export function createGradePost(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.Camera
): GradePost {
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));

  // Strength halved and radius tightened per user feedback: the bloom spread
  // is the visible glow pool; at this setting it hugs the tubes instead of
  // washing the wall.
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.175, 0.35, 0.72);
  composer.addPass(bloom);

  const grade = new ShaderPass(GradeShader);
  composer.addPass(grade);

  const output = new OutputPass();
  composer.addPass(output);

  return {
    setSize(width: number, height: number): void {
      composer.setSize(width, height);
      (grade.uniforms['uResolution'].value as THREE.Vector2).set(
        width * renderer.getPixelRatio(),
        height * renderer.getPixelRatio()
      );
    },
    render(): void {
      composer.render();
    },
    updateTime(seconds: number): void {
      grade.uniforms['uTime'].value = seconds;
    },
    dispose(): void {
      composer.dispose();
      bloom.dispose();
      grade.dispose();
      output.dispose();
    },
  };
}
