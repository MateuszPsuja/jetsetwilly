import * as THREE from 'three';
import { makeFiddleLeafTexture, makeRandom } from './materials';

/**
 * Fiddle-leaf fig in a terracotta ceramic pot, stylised for the den: slender
 * woody stems ~1.1-1.2 m tall with broad paddle leaves (42 in total) spread
 * from mid-stem to the top, total height ~1.7 m. The leaf palette is kept
 * dark and muted so the plant sits in the shadows of the night-time den.
 *
 * Local origin: centre of the pot bottom; the plant grows along +y.
 */

const POT_TOP_R = 0.13;
const POT_BOTTOM_R = 0.11;
const POT_H = 0.26;
const SOIL_Y = POT_H - 0.015;

const STEM_RADIUS = 0.0065;

interface StemSpec {
  leanX: number;
  leanZ: number;
  height: number;
}

const STEMS: StemSpec[] = [
  { leanX: 0.1, leanZ: 0.06, height: 1.22 },
  { leanX: -0.09, leanZ: 0.08, height: 1.14 },
  { leanX: 0.02, leanZ: -0.1, height: 1.05 },
];

/** Leaf parameters along each stem: t, yaw offset, tilt from vertical, scale. */
const LEAF_SLOTS = [
  { t: 0.24, yaw: 0.7, tilt: 1.3, scale: 0.55 },
  { t: 0.28, yaw: 5.1, tilt: 1.28, scale: 0.6 },
  { t: 0.32, yaw: 3.4, tilt: 1.25, scale: 0.65 },
  { t: 0.38, yaw: 1.2, tilt: 1.22, scale: 0.71 },
  { t: 0.45, yaw: 5.6, tilt: 1.2, scale: 0.78 },
  { t: 0.5, yaw: 3.0, tilt: 1.15, scale: 0.82 },
  { t: 0.55, yaw: 1.9, tilt: 1.1, scale: 0.86 },
  { t: 0.65, yaw: 4.1, tilt: 1.0, scale: 0.94 },
  { t: 0.7, yaw: 1.6, tilt: 0.95, scale: 0.98 },
  { t: 0.75, yaw: 0.3, tilt: 0.9, scale: 1.02 },
  { t: 0.84, yaw: 2.6, tilt: 0.8, scale: 1.1 },
  { t: 0.88, yaw: 5.9, tilt: 0.75, scale: 1.14 },
  { t: 0.91, yaw: 4.8, tilt: 0.7, scale: 1.18 },
  { t: 0.97, yaw: 1.4, tilt: 0.55, scale: 1.26 },
];

export function createPottedPlant(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'potted-plant';

  // ------------------------------------------------------------------
  // Terracotta pot with a rolled lip and a mounded soil dome inside
  // ------------------------------------------------------------------
  const potMaterial = new THREE.MeshStandardMaterial({ color: 0x813e29, roughness: 0.35 });
  const pot = new THREE.Mesh(
    new THREE.CylinderGeometry(POT_TOP_R, POT_BOTTOM_R, POT_H, 24),
    potMaterial
  );
  pot.position.y = POT_H / 2;
  pot.castShadow = true;
  pot.receiveShadow = true;
  group.add(pot);

  const rim = new THREE.Mesh(new THREE.TorusGeometry(POT_TOP_R, 0.012, 12, 32), potMaterial);
  rim.rotation.x = -Math.PI / 2;
  rim.position.y = POT_H;
  rim.castShadow = true;
  rim.receiveShadow = true;
  group.add(rim);

  const soil = new THREE.Mesh(
    new THREE.SphereGeometry(POT_TOP_R - 0.012, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0x3a2a1c, roughness: 1.0 })
  );
  soil.scale.y = 0.22;
  soil.position.y = SOIL_Y;
  soil.receiveShadow = true;
  group.add(soil);

  // ------------------------------------------------------------------
  // Woody stems on gentle outward curves
  // ------------------------------------------------------------------
  const stemMaterial = new THREE.MeshStandardMaterial({ color: 0x8a6a48, roughness: 0.8 });
  const stems: THREE.CatmullRomCurve3[] = [];
  for (const spec of STEMS) {
    const curve = new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(0, SOIL_Y, 0),
        new THREE.Vector3(spec.leanX * 0.25, SOIL_Y + spec.height * 0.35, spec.leanZ * 0.25),
        new THREE.Vector3(spec.leanX * 0.65, SOIL_Y + spec.height * 0.7, spec.leanZ * 0.65),
        new THREE.Vector3(spec.leanX, SOIL_Y + spec.height, spec.leanZ),
      ],
      false,
      'catmullrom',
      0.5
    );
    stems.push(curve);
    const stem = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 16, STEM_RADIUS, 6, false),
      stemMaterial
    );
    stem.castShadow = true;
    stem.receiveShadow = true;
    group.add(stem);
  }

  // ------------------------------------------------------------------
  // Fiddle leaves: alpha-tested planes on the stems, larger towards the top
  // ------------------------------------------------------------------
  const leafTexture = makeFiddleLeafTexture();
  const leafMaterial = new THREE.MeshStandardMaterial({
    map: leafTexture,
    side: THREE.DoubleSide,
    alphaTest: 0.5,
    roughness: 0.7,
  });
  const leafGeometry = new THREE.PlaneGeometry(0.105, 0.165);
  leafGeometry.translate(0, 0.165 / 2, 0);

  const rand = makeRandom(4242);
  const up = new THREE.Vector3(0, 1, 0);
  const dir = new THREE.Vector3();
  const quaternion = new THREE.Quaternion();

  stems.forEach((curve, stemIndex) => {
    for (const slot of LEAF_SLOTS) {
      const yaw = slot.yaw + stemIndex * 1.7 + (rand() - 0.5) * 0.5;
      const tilt = slot.tilt + (rand() - 0.5) * 0.2;
      dir
        .set(Math.sin(yaw) * Math.sin(tilt), Math.cos(tilt), Math.cos(yaw) * Math.sin(tilt))
        .normalize();
      quaternion.setFromUnitVectors(up, dir);

      const leaf = new THREE.Mesh(leafGeometry, leafMaterial);
      leaf.position.copy(curve.getPoint(slot.t));
      leaf.quaternion.copy(quaternion);
      const scale = slot.scale * (0.9 + rand() * 0.25);
      leaf.scale.setScalar(scale);
      leaf.castShadow = true;
      group.add(leaf);
    }
  });

  return group;
}