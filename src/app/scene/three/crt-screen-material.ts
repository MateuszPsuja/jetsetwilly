import * as THREE from 'three';

/**
 * CRT glass shader: barrel curvature, scanlines, phosphor glow, chromatic
 * aberration, rolling band, flicker and vignette on top of the live game
 * canvas texture. Output goes through the standard tone-mapping /
 * colour-space chunks so it composites correctly with the PBR scene.
 */
export function createCrtScreenMaterial(
  texture: THREE.Texture,
  resolution: THREE.Vector2,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTexture: { value: texture },
      uTime: { value: 0 },
      uResolution: { value: resolution },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;

      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uTexture;
      uniform float uTime;
      uniform vec2 uResolution;
      varying vec2 vUv;

      const float SAFE_INSET = 0.04;

      vec2 curveUv(vec2 uv) {
        uv = uv * 2.0 - 1.0;
        vec2 offset = abs(uv.yx) / 9.0;
        uv = uv + uv * offset * offset;
        return uv * 0.5 + 0.5;
      }

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }

      void main() {
        vec2 uv = curveUv((vUv - SAFE_INSET) / (1.0 - 2.0 * SAFE_INSET));
        if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) {
          gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0);
          return;
        }

        // Chromatic aberration, stronger towards the edges.
        float ca = (0.0009 + 0.0008 * length(uv - 0.5)) * (1.0 + 0.25 * sin(uTime * 2.1));
        vec3 col;
        col.r = texture2D(uTexture, uv + vec2(ca, 0.0)).r;
        col.g = texture2D(uTexture, uv).g;
        col.b = texture2D(uTexture, uv - vec2(ca, 0.0)).b;

        // Phosphor glow: cheap four-tap blur added back in.
        vec2 px = 1.0 / uResolution;
        vec3 glow = texture2D(uTexture, uv + vec2(px.x * 2.0, 0.0)).rgb;
        glow += texture2D(uTexture, uv - vec2(px.x * 2.0, 0.0)).rgb;
        glow += texture2D(uTexture, uv + vec2(0.0, px.y * 2.0)).rgb;
        glow += texture2D(uTexture, uv - vec2(0.0, px.y * 2.0)).rgb;
        col += glow * 0.0225;

        // Scanlines (curvature already compresses them near the edges).
        float scan = 0.86 + 0.14 * sin(uv.y * 440.0 * 6.28318);
        col *= scan;

        // Slow rolling brightness band + subtle mains flicker.
        col *= 0.985 + 0.015 * sin(uv.y * 6.0 - uTime * 1.6);
        col *= 0.99 + 0.01 * hash(vec2(floor(uTime * 24.0), 3.0));

        // Vignette.
        float d = distance(uv, vec2(0.5));
        col *= 1.0 - smoothstep(0.32, 0.72, d) * 0.55;

        // Static glass sheen towards the top of the tube.
        col += vec3(0.03) * smoothstep(0.55, 1.0, uv.y);

        // The tube is a light source: lift it above the room lighting.
        col *= 1.3;

        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    toneMapped: false,
  });
}
