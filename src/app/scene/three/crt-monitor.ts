import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createCrtScreenMaterial } from './crt-screen-material';

/**
 * Boxy 1980s portable CRT/TV: beige case, recessed slightly curved glass
 * screen (live game texture via a shader material), bezel, speaker grille,
 * two knobs, power lamp and a rear RF jack for the cable from the Spectrum.
 *
 * Local origin: centre of the case bottom; the screen faces +z.
 * Real-world scale: ~0.40 x 0.36 x 0.36 m.
 */

const CASE_W = 0.4;
const CASE_H = 0.36;
const CASE_D = 0.36;
const FRONT_Z = CASE_D / 2;
const SCREEN_CENTRE_Y = 0.205;
const SCREEN_W = 0.29;
const SCREEN_H = 0.246;
const SCREEN_BULGE = 0.004;

function makeScreenGeometry(): THREE.PlaneGeometry {
  const geo = new THREE.PlaneGeometry(SCREEN_W, SCREEN_H, 24, 24);
  const pos = geo.attributes['position'];
  for (let i = 0; i < pos.count; i++) {
    const nx = pos.getX(i) / (SCREEN_W / 2);
    const ny = pos.getY(i) / (SCREEN_H / 2);
    pos.setZ(i, SCREEN_BULGE * (1 - nx * nx) * (1 - ny * ny));
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

export interface CrtMonitor {
  group: THREE.Group;
  material: THREE.ShaderMaterial;
}

export function createCrtMonitor(screenTexture: THREE.Texture, resolution: THREE.Vector2): CrtMonitor {
  const group = new THREE.Group();
  group.name = 'crt-monitor';

  const caseMaterial = new THREE.MeshStandardMaterial({
    color: 0xb0a794,
    roughness: 0.62,
    metalness: 0.02,
  });
  const caseMesh = new THREE.Mesh(
    new RoundedBoxGeometry(CASE_W, CASE_H, CASE_D, 3, 0.012),
    caseMaterial
  );
  caseMesh.position.y = CASE_H / 2;
  caseMesh.castShadow = true;
  caseMesh.receiveShadow = true;
  group.add(caseMesh);

  // ------------------------------------------------------------------
  // Bezel frame around the screen opening
  // ------------------------------------------------------------------
  const bezelMaterial = new THREE.MeshStandardMaterial({
    color: 0x8f8674,
    roughness: 0.55,
    metalness: 0.02,
  });
  const bezelDepth = 0.012;
  const bezelZ = FRONT_Z + bezelDepth / 2 - 0.003;
  const barW = 0.03;
  const topBottomBarGeo = new THREE.BoxGeometry(0.34, barW, bezelDepth);
  for (const sy of [1, -1]) {
    const bar = new THREE.Mesh(topBottomBarGeo, bezelMaterial);
    bar.position.set(0, SCREEN_CENTRE_Y + sy * (SCREEN_H / 2 + barW / 2 - 0.005), bezelZ);
    bar.castShadow = true;
    group.add(bar);
  }
  const sideBarGeo = new THREE.BoxGeometry(barW, SCREEN_H + 0.06, bezelDepth);
  for (const sx of [-1, 1]) {
    const bar = new THREE.Mesh(sideBarGeo, bezelMaterial);
    bar.position.set(sx * (SCREEN_W / 2 + barW / 2 - 0.005), SCREEN_CENTRE_Y, bezelZ);
    bar.castShadow = true;
    group.add(bar);
  }

  // ------------------------------------------------------------------
  // Screen (live game canvas via CRT shader)
  // ------------------------------------------------------------------
  const material = createCrtScreenMaterial(screenTexture, resolution);
  const screen = new THREE.Mesh(makeScreenGeometry(), material);
  screen.position.set(0, SCREEN_CENTRE_Y, FRONT_Z + 0.0008);
  group.add(screen);

  // ------------------------------------------------------------------
  // Speaker grille (bottom right) + knobs (bottom left) + power lamp
  // ------------------------------------------------------------------
  const grilleMaterial = new THREE.MeshStandardMaterial({ color: 0x38342c, roughness: 0.8 });
  const slotGeo = new THREE.BoxGeometry(0.005, 0.04, 0.006);
  for (let i = 0; i < 9; i++) {
    const slot = new THREE.Mesh(slotGeo, grilleMaterial);
    slot.position.set(0.08 + i * 0.0115, 0.036, FRONT_Z + 0.001);
    group.add(slot);
  }

  const knobMaterial = new THREE.MeshStandardMaterial({ color: 0x4a4a4e, roughness: 0.4 });
  const pointerMaterial = new THREE.MeshStandardMaterial({ color: 0xd8d4c8, roughness: 0.5 });
  const knobGeo = new THREE.CylinderGeometry(0.017, 0.017, 0.014, 20);
  for (const kx of [-0.13, -0.075]) {
    const knob = new THREE.Mesh(knobGeo, knobMaterial);
    knob.rotation.x = Math.PI / 2;
    knob.position.set(kx, 0.036, FRONT_Z + 0.004);
    knob.castShadow = true;
    group.add(knob);
    const pointer = new THREE.Mesh(new THREE.BoxGeometry(0.003, 0.011, 0.004), pointerMaterial);
    pointer.position.set(kx, 0.044, FRONT_Z + 0.012);
    group.add(pointer);
  }

  const powerLamp = new THREE.Mesh(
    new THREE.SphereGeometry(0.0035, 10, 8),
    new THREE.MeshStandardMaterial({
      color: 0x551111,
      emissive: 0xff2a1a,
      emissiveIntensity: 1.6,
      roughness: 0.3,
    })
  );
  powerLamp.position.set(0.183, 0.036, FRONT_Z + 0.0005);
  group.add(powerLamp);

  // ------------------------------------------------------------------
  // RF jack on the left face (cable anchor from the Spectrum)
  // ------------------------------------------------------------------
  const jackMaterial = new THREE.MeshStandardMaterial({ color: 0x6e6e74, roughness: 0.35, metalness: 0.7 });
  const jack = new THREE.Mesh(new THREE.CylinderGeometry(0.0075, 0.0075, 0.016, 14), jackMaterial);
  jack.rotation.z = Math.PI / 2;
  jack.position.set(-CASE_W / 2 - 0.006, 0.1, -0.04);
  group.add(jack);

  return { group, material };
}

/** Local-space position of the RF jack tip, for cable routing. */
export const CRT_RF_JACK_LOCAL = new THREE.Vector3(-CASE_W / 2 - 0.014, 0.1, -0.04);