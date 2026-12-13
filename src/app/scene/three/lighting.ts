import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { DESK_TOP_Y } from './room';

export interface LightingRig {
  dispose(): void;
}

/**
 * Night-time game den: near-black warm background, a dim warm hemisphere
 * ambient, one warm key spot raking down on the desk/TV from off-frame, a
 * cool screen-spill point in front of the tube, a small warm accent over the
 * shelf, and a low-intensity RoomEnvironment PMREM for reflections only.
 */
export function createLighting(scene: THREE.Scene, renderer: THREE.WebGLRenderer): LightingRig {
  scene.background = new THREE.Color(0x080607);
  scene.fog = new THREE.Fog(0x080607, 3.2, 7.5);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const environment = new RoomEnvironment();
  const envMap = pmrem.fromScene(environment, 0.04).texture;
  scene.environment = envMap;
  scene.environmentIntensity = 0.15;
  environment.dispose();
  pmrem.dispose();

  const ambient = new THREE.HemisphereLight(0x3a2e22, 0x1a120c, 0.4);

  // Key: warm practical from above/front-left, off-frame, onto the desk.
  const key = new THREE.SpotLight(0xffc182, 13, 7, 0.52, 0.6, 2);
  key.position.set(-0.95, 2.4, -0.65);
  key.target.position.set(0.05, DESK_TOP_Y + 0.1, -1.9);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.near = 0.8;
  key.shadow.camera.far = 5.5;
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.02;

  // Screen spill: cool light in front of the tube glass, onto desk + Spectrum.
  const screenSpill = new THREE.PointLight(0xbfd6ff, 1.2, 2.1, 2);
  screenSpill.position.set(0.02, DESK_TOP_Y + 0.31, -1.72);

  // Shelf accent: small warm pool over the game boxes.
  const shelfAccent = new THREE.PointLight(0xff9e5e, 0.55, 1.3, 2);
  shelfAccent.position.set(0.52, 1.68, -1.98);

  scene.add(ambient, key, key.target, screenSpill, shelfAccent);

  return {
    dispose(): void {
      scene.remove(ambient, key, key.target, screenSpill, shelfAccent);
      ambient.dispose();
      key.dispose();
      screenSpill.dispose();
      shelfAccent.dispose();
      envMap.dispose();
      scene.environment = null;
      scene.background = null;
      scene.fog = null;
    },
  };
}