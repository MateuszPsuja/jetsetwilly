import * as THREE from 'three';
import { makeSteamTexture } from './materials';

/**
 * Animated steam wisps for a hot mug: three tiny textured planes looping a
 * rise-and-fade cycle with a gentle sway. Local origin sits at the coffee
 * surface; call `update(elapsed)` once per frame.
 */

export interface MugSteam {
  group: THREE.Group;
  update(elapsed: number): void;
}

interface Wisp {
  mesh: THREE.Mesh;
  material: THREE.MeshBasicMaterial;
  phase: number;
  speed: number;
  baseX: number;
  baseZ: number;
  peakOpacity: number;
}

const WISP_SPECS = [
  { phase: 0.0, speed: 0.26, baseX: 0.002, baseZ: 0.0, peakOpacity: 0.04 },
];

export function createMugSteam(): MugSteam {
  const group = new THREE.Group();
  group.name = 'mug-steam';

  const texture = makeSteamTexture();
  const geometry = new THREE.PlaneGeometry(0.032, 0.07);
  geometry.translate(0, 0.035, 0);

  const wisps: Wisp[] = WISP_SPECS.map((spec) => {
    const material = new THREE.MeshBasicMaterial({
      map: texture,
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
      color: 0xffffff,
      opacity: 0,
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.renderOrder = 20;
    group.add(mesh);
    return { mesh, material, ...spec };
  });

  const update = (elapsed: number): void => {
    for (const wisp of wisps) {
      const t = (elapsed * wisp.speed + wisp.phase) % 1;
      const fadeIn = Math.min(1, t / 0.25);
      const fadeOut = t > 0.7 ? Math.max(0, 1 - (t - 0.7) / 0.3) : 1;
      wisp.material.opacity = wisp.peakOpacity * fadeIn * fadeOut;
      const sway = elapsed * 1.7 + wisp.phase * Math.PI * 2;
      wisp.mesh.position.set(
        wisp.baseX + Math.sin(sway) * 0.012 * t,
        t * 0.035,
        wisp.baseZ + Math.cos(elapsed * 1.3 + wisp.phase * Math.PI * 2) * 0.008 * t
      );
      const scale = 0.8 + t * 0.4;
      wisp.mesh.scale.set(scale, scale, 1);
    }
  };

  return { group, update };
}