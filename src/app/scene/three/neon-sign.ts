import * as THREE from 'three';
import {
  makeNeonSignHaloTexture,
  makeNeonSignWallGlowTexture,
  NEON_GLYPHS,
  NEON_LAYOUT,
  STRIPE_COLORS,
} from './materials';
import { createNeonFlicker } from './neon-flicker';

/**
 * Sinclair-style neon wall sign built as real geometry in the storefront-neon
 * look: single-stroke glass tubes for the `sinclair` wordmark and four blue
 * stripes standing off the wall, a blurred blue halo plane hugging the tubes
 * (no sharp core copy, so no ghost letterforms), and a subtle cool gradient
 * pool on the wall behind. No backboard (user-directed removal). Translucent
 * bluish glass tubes: lit `MeshStandardMaterial` at `TUBE_OPACITY` shaded by
 * the room ambient/IBL, with self-emissive glow above the bloom threshold so
 * the wordmark visibly pops. Each letter and stripe owns its group and
 * material; the `c` of `sinclair` runs on an electrical flicker controller
 * (steady/sputter/dropout) that drives its emissive, the pooled halo, the
 * wall glow and a small cool point light in front of the tubes.
 * Local origin: centre of the sign; +z faces into the room.
 */

const SIGN_WIDTH = 0.72;
const SIGN_HEIGHT = (NEON_LAYOUT.canvasH / NEON_LAYOUT.canvasW) * SIGN_WIDTH;

// Storefront-style standoff: room.ts places the sign group this many metres
// in front of the wall, so the tubes read as mounted off the plaster on
// standoffs instead of flush against it.
export const NEON_SIGN_STANDOFF = 0.12;

const TUBE_RADIUS = 0.006;
const STRIPE_RADIUS = 0.01;

const TUBE_Z = 0.03;

const HALO_Z = 0.023;
// Glow alphas halved from the original 0.9 / 1.0 per user feedback.
const HALO_OPACITY = 0.45;

const WALL_GLOW_WIDTH = 1.8;
const WALL_GLOW_HEIGHT = 1.5;
const WALL_GLOW_TINT = 0x666666;
const WALL_GLOW_OPACITY = 0.5;
const WALL_GLOW_Z = 0.002;

// Self-illumination above the bloom threshold (grade-post: 0.72): at the
// wordmark colour the steady state sits just over the threshold, so bloom is
// visible and dies as sputter/dropout levels pull the emissive under it.
// One tunable to dial the whole sign (1.7 blew out; user asked it down).
const PEAK_EMISSIVE = 1.4;

// Translucent glass: tubes and stripes blend with what is behind them.
const TUBE_OPACITY = 0.8;

const WORDMARK_CORE = '#7ab8ff';

const UP = new THREE.Vector3(0, 1, 0);

// The default broken element: the `c` of `sinclair`. Any named segment can
// be targeted instead (see neon-flicker.ts).
const FLICKER_TARGET = 'letter-c';
const FLICKER_FREQUENCY = 0.3;

// Cool-blue point light in front of the tubes (r187: intensity in candela).
// Smoothed with an exponential lerp so surfaces don't strobe, but sputter
// still wobbles it. No shadow casting.
const LIGHT_COLOR = 0x7ab8ff;
const LIGHT_BASE = 0.5;
const LIGHT_DISTANCE = 0.75;
const LIGHT_Z = 0.06;
const LIGHT_SMOOTH_RATE = 10;

// The wall-glow pool follows a heavily smoothed aggregate (slower rate) so
// one dead letter only eases the ambient pool instead of snapping it.
const WALL_GLOW_SMOOTH_RATE = 4;

// Frame-step clamp for the flicker controller (hitch/tab-switch guard).
const MAX_DT = 0.1;

export interface NeonSign {
  group: THREE.Group;
  update(elapsed: number): void;
}

export function createNeonSign(): NeonSign {
  const group = new THREE.Group();
  group.name = 'neon-sign';

  // Metres per texture pixel: the tube layout mirrors the canvas layout.
  const k = SIGN_WIDTH / NEON_LAYOUT.canvasW;
  const toWorld = (px: number, py: number): THREE.Vector3 =>
    new THREE.Vector3(
      (px - NEON_LAYOUT.canvasW / 2) * k,
      (NEON_LAYOUT.canvasH / 2 - py) * k,
      TUBE_Z
    );

  const wallGlowMaterial = new THREE.MeshBasicMaterial({
    map: makeNeonSignWallGlowTexture(WALL_GLOW_WIDTH, WALL_GLOW_HEIGHT),
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    color: WALL_GLOW_TINT,
    opacity: WALL_GLOW_OPACITY,
  });
  const wallGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(WALL_GLOW_WIDTH, WALL_GLOW_HEIGHT),
    wallGlowMaterial
  );
  wallGlow.name = 'neon-sign-wall-glow';
  // Negative offset cancels the group's standoff so the pool stays on the wall.
  wallGlow.position.z = WALL_GLOW_Z - NEON_SIGN_STANDOFF;
  group.add(wallGlow);

  const haloMaterial = new THREE.MeshBasicMaterial({
    map: makeNeonSignHaloTexture(),
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    opacity: HALO_OPACITY,
  });
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(SIGN_WIDTH, SIGN_HEIGHT), haloMaterial);
  halo.name = 'neon-sign-halo';
  halo.position.z = HALO_Z;
  group.add(halo);

  const tubeGeometry = new THREE.CylinderGeometry(1, 1, 1, 16, 1, true);
  const jointGeometry = new THREE.SphereGeometry(1, 16, 12);

  const addTube = (
    parent: THREE.Object3D,
    points: THREE.Vector3[],
    material: THREE.Material,
    radius: number
  ): void => {
    for (let i = 0; i < points.length - 1; i++) {
      const a = points[i];
      const dir = new THREE.Vector3().subVectors(points[i + 1], a);
      const length = dir.length();
      const segment = new THREE.Mesh(tubeGeometry, material);
      segment.position.copy(a).addScaledVector(dir, 0.5);
      segment.quaternion.setFromUnitVectors(UP, dir.normalize());
      segment.scale.set(radius, length, radius);
      parent.add(segment);
    }
    for (const point of points) {
      const joint = new THREE.Mesh(jointGeometry, material);
      joint.position.copy(point);
      joint.scale.setScalar(radius);
      parent.add(joint);
    }
  };

  const makeTubeMaterial = (color: string): THREE.MeshStandardMaterial =>
    new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: PEAK_EMISSIVE,
      roughness: 0.3,
      metalness: 0.15,
      transparent: true,
      opacity: TUBE_OPACITY,
      depthWrite: false,
    });

  const flicker = createNeonFlicker({
    enabled: true,
    flickerFrequency: FLICKER_FREQUENCY,
    minIntensity: 0.2,
    maxIntensity: 1.0,
    dropoutMin: 0.05,
    dropoutMax: 0.15,
  });
  flicker.addTarget(FLICKER_TARGET);

  interface TubeEntry {
    material: THREE.MeshStandardMaterial;
    /** Controller target driving this material; null = steady at peak. */
    targetName: string | null;
  }
  const tubeEntries: TubeEntry[] = [];

  // First occurrence of a letter gets the bare name; repeats get an index
  // suffix (the `sinclair` wordmark contains two `i`s).
  const letterNameCounts = new Map<string, number>();
  const nextLetterGroupName = (ch: string): string => {
    const seen = letterNameCounts.get(ch) ?? 0;
    letterNameCounts.set(ch, seen + 1);
    return seen === 0 ? `letter-${ch}` : `letter-${ch}${seen + 1}`;
  };

  // Wordmark tubes from the shared glyph table, one group + material per letter.
  let penX = 0;
  for (const letter of 'sinclair') {
    const glyph = NEON_GLYPHS[letter];
    const letterGroupName = nextLetterGroupName(letter);
    const letterGroup = new THREE.Group();
    letterGroup.name = letterGroupName;
    const letterMaterial = makeTubeMaterial(WORDMARK_CORE);
    tubeEntries.push({
      material: letterMaterial,
      targetName: letterGroupName === FLICKER_TARGET ? FLICKER_TARGET : null,
    });
    for (const stroke of glyph.strokes) {
      addTube(
        letterGroup,
        stroke.map(([gx, gy]) =>
          toWorld(
            NEON_LAYOUT.left + penX + gx * NEON_LAYOUT.scale,
            NEON_LAYOUT.baseline - gy * NEON_LAYOUT.scale
          )
        ),
        letterMaterial,
        TUBE_RADIUS
      );
    }
    group.add(letterGroup);
    penX += glyph.w * NEON_LAYOUT.scale + NEON_LAYOUT.kern;
  }

  // Rainbow stripe tubes: one group + material per stripe, steady at peak.
  const shear = 0.35 * (NEON_LAYOUT.stripeBottom - NEON_LAYOUT.stripeTop);
  STRIPE_COLORS.forEach((color, i) => {
    const x = NEON_LAYOUT.canvasW * NEON_LAYOUT.stripeX0Frac + i * NEON_LAYOUT.stripeGap;
    const stripeGroup = new THREE.Group();
    stripeGroup.name = `stripe-${i}`;
    const stripeMaterial = makeTubeMaterial(color);
    tubeEntries.push({ material: stripeMaterial, targetName: null });
    addTube(
      stripeGroup,
      [toWorld(x, NEON_LAYOUT.stripeBottom), toWorld(x + shear, NEON_LAYOUT.stripeTop)],
      stripeMaterial,
      STRIPE_RADIUS
    );
    group.add(stripeGroup);
  });

  const signLight = new THREE.PointLight(LIGHT_COLOR, 0, LIGHT_DISTANCE, 2);
  signLight.name = 'neon-sign-light';
  signLight.position.set(0, 0, LIGHT_Z);
  signLight.castShadow = false;
  group.add(signLight);

  let lastElapsed = 0;
  let wallGlowLevel = 1;

  const update = (elapsed: number): void => {
    const dt = Math.min(Math.max(elapsed - lastElapsed, 0), MAX_DT);
    lastElapsed = elapsed;
    if (dt <= 0) return;

    flicker.update(dt);

    for (let i = 0; i < tubeEntries.length; i++) {
      const entry = tubeEntries[i];
      const level = entry.targetName === null ? 1 : flicker.getLevel(entry.targetName);
      entry.material.emissiveIntensity = PEAK_EMISSIVE * level;
    }

    const aggregate = flicker.getAggregateLevel();
    haloMaterial.opacity = HALO_OPACITY * aggregate;

    wallGlowLevel += (aggregate - wallGlowLevel) * (1 - Math.exp(-dt * WALL_GLOW_SMOOTH_RATE));
    wallGlowMaterial.opacity = WALL_GLOW_OPACITY * wallGlowLevel;

    signLight.intensity +=
      (LIGHT_BASE * aggregate - signLight.intensity) * (1 - Math.exp(-dt * LIGHT_SMOOTH_RATE));
  };

  return { group, update };
}
