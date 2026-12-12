import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export interface LightingRig {
  dispose(): void;
}

/**
 * Warm dusk key light through the window, cool fill, soft ambient and a
 * RoomEnvironment PMREM map for PBR reflections.
 */
export function createLighting(scene: THREE.Scene, renderer: THREE.WebGLRenderer): LightingRig {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const environment = new RoomEnvironment();
  const envMap = pmrem.fromScene(environment, 0.04).texture;
  scene.environment = envMap;
  scene.environmentIntensity = 0.32;
  environment.dispose();
  pmrem.dispose();

  const ambient = new THREE.HemisphereLight(0x46536e, 0x33291d, 0.5);

  // Key: low warm sun raking in through the left-wall window.
  const key = new THREE.DirectionalLight(0xffc98f, 2.4);
  key.position.set(-3.4, 2.5, 0.7);
  key.target.position.set(0.3, 0.7, -1.8);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.near = 0.5;
  key.shadow.camera.far = 9;
  key.shadow.camera.left = -2.6;
  key.shadow.camera.right = 2.6;
  key.shadow.camera.top = 2.6;
  key.shadow.camera.bottom = -2.6;
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.022;

  // Fill: cool bounce from the front-right so shadows stay readable.
  const fill = new THREE.DirectionalLight(0x93b2ff, 0.4);
  fill.position.set(2.6, 1.9, 2.4);

  scene.add(ambient, key, key.target, fill);

  return {
    dispose(): void {
      scene.remove(ambient, key, key.target, fill);
      ambient.dispose();
      key.dispose();
      fill.dispose();
      envMap.dispose();
      scene.environment = null;
    },
  };
}