import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createCrtScreenMaterial } from './crt-screen-material';
import { makeCanvasTexture, makeWalnutTexture } from './materials';

/**
 * Wood-clad 1980s console TV: dark walnut cabinet, deep charcoal bezel around
 * a slightly curved 4:3 glass (live game texture via a shader material), a
 * front control strip with piano keys, knobs, a power LED, a brand plate and
 * a speaker grille, plus a left-face RF jack for the cable from the Spectrum.
 *
 * Local origin: centre of the cabinet bottom; the screen faces +z.
 * Real-world scale: ~0.62 x 0.54 x 0.46 m.
 */

const CASE_W = 0.62;
const CASE_H = 0.52;
const CASE_D = 0.46;
const BASE_H = 0.018;
const FRONT_Z = CASE_D / 2;

const SCREEN_W = 0.44;
const SCREEN_H = 0.33;
const SCREEN_BULGE = 0.005;
const SCREEN_CENTRE_X = -0.065;
const SCREEN_CENTRE_Y = BASE_H + 0.285;

const BEZEL_BAR_W = 0.03;
const BEZEL_DEPTH = 0.03;
const BEZEL_OVERLAP = 0.006;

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

function makeBrandPlateTexture(): THREE.CanvasTexture {
  return makeCanvasTexture(256, 80, (ctx, w, h) => {
    ctx.fillStyle = '#17130f';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#6e5a3a';
    ctx.lineWidth = 3;
    ctx.strokeRect(3, 3, w - 6, h - 6);
    const chrome = ctx.createLinearGradient(0, 14, 0, h - 14);
    chrome.addColorStop(0, '#f2f2f6');
    chrome.addColorStop(0.5, '#8a8f9c');
    chrome.addColorStop(0.55, '#dfe3ec');
    chrome.addColorStop(1, '#a7adbc');
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 34px monospace';
    ctx.fillStyle = chrome;
    ctx.fillText('SONITRON', w / 2, h / 2 + 2);
  });
}

export interface ConsoleTv {
  group: THREE.Group;
  material: THREE.ShaderMaterial;
}

export function createConsoleTv(
  screenTexture: THREE.Texture,
  resolution: THREE.Vector2
): ConsoleTv {
  const group = new THREE.Group();
  group.name = 'console-tv';

  // ------------------------------------------------------------------
  // Walnut cabinet on a recessed plinth
  // ------------------------------------------------------------------
  const plinthMaterial = new THREE.MeshStandardMaterial({ color: 0x14100c, roughness: 0.8 });
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(CASE_W - 0.06, BASE_H, CASE_D - 0.06), plinthMaterial);
  plinth.position.y = BASE_H / 2;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  group.add(plinth);

  const caseMaterial = new THREE.MeshStandardMaterial({
    map: makeWalnutTexture(),
    roughness: 0.5,
    metalness: 0.04,
  });
  const caseMesh = new THREE.Mesh(
    new RoundedBoxGeometry(CASE_W, CASE_H, CASE_D, 3, 0.014),
    caseMaterial
  );
  caseMesh.position.y = BASE_H + CASE_H / 2;
  caseMesh.castShadow = true;
  caseMesh.receiveShadow = true;
  group.add(caseMesh);

  // ------------------------------------------------------------------
  // Charcoal bezel: bars proud of the case front, glass recessed behind
  // ------------------------------------------------------------------
  const bezelMaterial = new THREE.MeshStandardMaterial({
    color: 0x1c1a18,
    roughness: 0.6,
    metalness: 0.05,
  });
  const bezelZ = FRONT_Z + BEZEL_DEPTH / 2 - 0.002;
  const sideOffset = SCREEN_W / 2 + BEZEL_BAR_W / 2 - BEZEL_OVERLAP;
  const topBottomBarGeo = new THREE.BoxGeometry(SCREEN_W + BEZEL_BAR_W * 2 - 0.012, BEZEL_BAR_W, BEZEL_DEPTH);
  for (const sy of [1, -1]) {
    const bar = new THREE.Mesh(topBottomBarGeo, bezelMaterial);
    bar.position.set(
      SCREEN_CENTRE_X,
      SCREEN_CENTRE_Y + sy * (SCREEN_H / 2 + BEZEL_BAR_W / 2 - BEZEL_OVERLAP),
      bezelZ
    );
    bar.castShadow = true;
    group.add(bar);
  }
  const sideBarGeo = new THREE.BoxGeometry(BEZEL_BAR_W, SCREEN_H + BEZEL_BAR_W * 2 - 0.012, BEZEL_DEPTH);
  for (const sx of [-1, 1]) {
    const bar = new THREE.Mesh(sideBarGeo, bezelMaterial);
    bar.position.set(SCREEN_CENTRE_X + sx * sideOffset, SCREEN_CENTRE_Y, bezelZ);
    bar.castShadow = true;
    group.add(bar);
  }

  // ------------------------------------------------------------------
  // Screen (live game canvas via CRT shader), recessed in the bezel
  // ------------------------------------------------------------------
  const material = createCrtScreenMaterial(screenTexture, resolution);
  const screen = new THREE.Mesh(makeScreenGeometry(), material);
  screen.position.set(SCREEN_CENTRE_X, SCREEN_CENTRE_Y, FRONT_Z + 0.0025);
  group.add(screen);

  // ------------------------------------------------------------------
  // Control strip right of the glass
  // ------------------------------------------------------------------
  const stripX = 0.2425;

  const brandPlate = new THREE.Mesh(
    new THREE.PlaneGeometry(0.104, 0.032),
    new THREE.MeshStandardMaterial({ map: makeBrandPlateTexture(), roughness: 0.45, metalness: 0.15 })
  );
  brandPlate.position.set(stripX, BASE_H + 0.442, FRONT_Z + 0.0015);
  group.add(brandPlate);

  const keyMaterial = new THREE.MeshStandardMaterial({ color: 0x24201c, roughness: 0.35, metalness: 0.08 });
  const keyGeo = new THREE.BoxGeometry(0.015, 0.056, 0.013);
  for (let i = 0; i < 5; i++) {
    const key = new THREE.Mesh(keyGeo, keyMaterial);
    key.position.set(stripX + (i - 2) * 0.0225, BASE_H + 0.356, FRONT_Z + 0.004);
    key.castShadow = true;
    group.add(key);
  }

  const knobMaterial = new THREE.MeshStandardMaterial({ color: 0x3c3a38, roughness: 0.4, metalness: 0.2 });
  const pointerMaterial = new THREE.MeshStandardMaterial({ color: 0xd8d4c8, roughness: 0.5 });
  const knobGeo = new THREE.CylinderGeometry(0.0165, 0.0165, 0.015, 20);
  for (const kx of [0.213, 0.272]) {
    const knob = new THREE.Mesh(knobGeo, knobMaterial);
    knob.rotation.x = Math.PI / 2;
    knob.position.set(kx, BASE_H + 0.262, FRONT_Z + 0.005);
    knob.castShadow = true;
    group.add(knob);
    const pointer = new THREE.Mesh(new THREE.BoxGeometry(0.003, 0.012, 0.004), pointerMaterial);
    pointer.position.set(kx, BASE_H + 0.27, FRONT_Z + 0.013);
    group.add(pointer);
  }

  const powerLed = new THREE.Mesh(
    new THREE.SphereGeometry(0.0042, 10, 8),
    new THREE.MeshStandardMaterial({
      color: 0x551111,
      emissive: 0xff2a1a,
      emissiveIntensity: 2.2,
      roughness: 0.3,
    })
  );
  powerLed.position.set(stripX, BASE_H + 0.187, FRONT_Z + 0.002);
  group.add(powerLed);

  const grilleMaterial = new THREE.MeshStandardMaterial({ color: 0x121009, roughness: 0.85 });
  const slotGeo = new THREE.BoxGeometry(0.005, 0.05, 0.006);
  for (let i = 0; i < 6; i++) {
    const slot = new THREE.Mesh(slotGeo, grilleMaterial);
    slot.position.set(stripX + (i - 2.5) * 0.0175, BASE_H + 0.115, FRONT_Z + 0.001);
    group.add(slot);
  }

  // ------------------------------------------------------------------
  // RF jack on the left face (cable anchor from the Spectrum)
  // ------------------------------------------------------------------
  const jackMaterial = new THREE.MeshStandardMaterial({ color: 0x6e6e74, roughness: 0.35, metalness: 0.7 });
  const jack = new THREE.Mesh(new THREE.CylinderGeometry(0.0075, 0.0075, 0.018, 14), jackMaterial);
  jack.rotation.z = Math.PI / 2;
  jack.position.set(-CASE_W / 2 - 0.006, BASE_H + 0.12, -0.06);
  group.add(jack);

  return { group, material };
}

/** Local-space position of the RF jack tip, for cable routing. */
export const TV_RF_JACK_LOCAL = new THREE.Vector3(-CASE_W / 2 - 0.015, BASE_H + 0.12, -0.06);