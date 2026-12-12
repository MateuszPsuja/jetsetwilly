import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { makeCanvasTexture } from './materials';

/**
 * ZX Spectrum 48K "toaster": black slab case, 40 rubber keys in the
 * authentic 4x10 membrane layout, Sinclair-style stripes (red, yellow,
 * green, cyan at 24 degrees) with the wordmark on the right of the deck.
 *
 * Local origin: centre of the case bottom; the keyboard faces +z.
 * Real-world scale: ~0.30 x 0.21 x 0.063 m.
 */

// Verified 48K key layout (4 rows x 10 keys; CAPS SHIFT bottom-left,
// SYMBOL SHIFT + SPACE bottom-right, ENTER row-3 right).
const KEY_ROWS: string[][] = [
  ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'],
  ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
  ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', 'ENTER'],
  ['CAPS', 'Z', 'X', 'C', 'V', 'B', 'N', 'M', 'SYMBOL', 'SPACE'],
];

const CASE_W = 0.3;
const CASE_D = 0.21;
const CASE_H = 0.058;
const FOOT_H = 0.005;
const DECK_Y = FOOT_H + CASE_H; // top surface of the case

const KEY_W = 0.0146;
const KEY_H = 0.0055;
const KEY_D = 0.017;
const PITCH_X = 0.0178;
const PITCH_Z = 0.021;
const KB_CENTRE_X = -0.045;
const KB_CENTRE_Z = 0.0;

const ATLAS_CELL_W = 64;
const ATLAS_CELL_H = 48;

function makeLegendAtlas(): THREE.CanvasTexture {
  return makeCanvasTexture(
    ATLAS_CELL_W * 10,
    ATLAS_CELL_H * 4,
    (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#efece2';
      KEY_ROWS.forEach((row, r) => {
        row.forEach((legend, c) => {
          const cx = c * ATLAS_CELL_W + ATLAS_CELL_W / 2;
          const cy = r * ATLAS_CELL_H + ATLAS_CELL_H / 2;
          if (legend === 'CAPS' || legend === 'SYMBOL') {
            ctx.font = 'bold 15px monospace';
            ctx.fillText(legend, cx, cy - 8);
            ctx.font = 'bold 15px monospace';
            ctx.fillText('SHIFT', cx, cy + 9);
          } else if (legend.length > 2) {
            ctx.font = 'bold 16px monospace';
            ctx.fillText(legend, cx, cy);
          } else {
            ctx.font = 'bold 27px monospace';
            ctx.fillText(legend, cx, cy + 1);
          }
        });
      });
    }
  );
}

function makeStripeDecal(): THREE.CanvasTexture {
  return makeCanvasTexture(320, 256, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    // Wordmark above the stripes.
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#e8e4d8';
    ctx.font = 'bold 34px monospace';
    ctx.fillText('ZX Spectrum', w / 2, 46);
    ctx.font = '16px monospace';
    ctx.fillStyle = '#9a968c';
    ctx.fillText('48K', w / 2, 82);

    // Four stripes at 24 degrees (Sinclair palette: red, yellow, green, cyan).
    const stripes = ['#e03010', '#f2c200', '#20a830', '#20c8d8'];
    ctx.save();
    ctx.translate(w / 2, 168);
    ctx.rotate((-24 * Math.PI) / 180);
    stripes.forEach((color, i) => {
      ctx.fillStyle = color;
      ctx.fillRect(-110, -46 + i * 24, 220, 18);
    });
    ctx.restore();
  });
}

/** Rewrites a plane's UVs to one cell of the legend atlas. */
function setAtlasCellUv(geometry: THREE.PlaneGeometry, col: number, row: number): void {
  const inset = 3 / (ATLAS_CELL_W * 10);
  const u0 = col / 10 + inset;
  const u1 = (col + 1) / 10 - inset;
  const v1 = 1 - row / 4 - inset / 4;
  const v0 = 1 - (row + 1) / 4 + inset / 4;
  // PlaneGeometry vertex order: (0,1) (1,1) (0,0) (1,0).
  const uvs = geometry.attributes['uv'] as THREE.BufferAttribute;
  uvs.setXY(0, u0, v1);
  uvs.setXY(1, u1, v1);
  uvs.setXY(2, u0, v0);
  uvs.setXY(3, u1, v0);
  uvs.needsUpdate = true;
}

export function createZxSpectrum(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'zx-spectrum';

  // ------------------------------------------------------------------
  // Case
  // ------------------------------------------------------------------
  const caseMaterial = new THREE.MeshStandardMaterial({
    color: 0x1b1b1e,
    roughness: 0.52,
    metalness: 0.05,
  });
  const caseMesh = new THREE.Mesh(
    new RoundedBoxGeometry(CASE_W, CASE_H, CASE_D, 3, 0.006),
    caseMaterial
  );
  caseMesh.position.y = FOOT_H + CASE_H / 2;
  caseMesh.castShadow = true;
  caseMesh.receiveShadow = true;
  group.add(caseMesh);

  const footMaterial = new THREE.MeshStandardMaterial({ color: 0x101012, roughness: 0.95 });
  const footGeo = new THREE.CylinderGeometry(0.009, 0.009, FOOT_H, 12);
  for (const [fx, fz] of [
    [-0.12, -0.078],
    [0.12, -0.078],
    [-0.12, 0.078],
    [0.12, 0.078],
  ]) {
    const foot = new THREE.Mesh(footGeo, footMaterial);
    foot.position.set(fx, FOOT_H / 2, fz);
    group.add(foot);
  }

  // Keyboard bed: dark recessed-looking plate on the deck.
  const bed = new THREE.Mesh(
    new THREE.BoxGeometry(0.192, 0.003, 0.108),
    new THREE.MeshStandardMaterial({ color: 0x0d0d0f, roughness: 0.88 })
  );
  bed.position.set(KB_CENTRE_X, DECK_Y + 0.0015, KB_CENTRE_Z);
  bed.receiveShadow = true;
  group.add(bed);
  const bedTop = DECK_Y + 0.003;

  // ------------------------------------------------------------------
  // 40 rubber keys + legends
  // ------------------------------------------------------------------
  const rubberMaterial = new THREE.MeshStandardMaterial({
    color: 0x2f2f35,
    roughness: 0.92,
    metalness: 0,
  });
  const keyGeo = new RoundedBoxGeometry(KEY_W, KEY_H, KEY_D, 2, 0.0018);

  const legendTexture = makeLegendAtlas();
  const legendMaterial = new THREE.MeshStandardMaterial({
    map: legendTexture,
    alphaTest: 0.5,
    roughness: 0.85,
    metalness: 0,
  });
  const legendGeoBase = new THREE.PlaneGeometry(0.0118, 0.0118);

  KEY_ROWS.forEach((row, r) => {
    row.forEach((legend, c) => {
      const x = KB_CENTRE_X + (c - 4.5) * PITCH_X;
      const z = KB_CENTRE_Z + (r - 1.5) * PITCH_Z;

      const key = new THREE.Mesh(keyGeo, rubberMaterial);
      key.position.set(x, bedTop + KEY_H / 2 - 0.0008, z);
      key.castShadow = true;
      key.receiveShadow = true;
      group.add(key);

      const legendGeo = legendGeoBase.clone();
      setAtlasCellUv(legendGeo, c, r);
      const legendMesh = new THREE.Mesh(legendGeo, legendMaterial);
      legendMesh.rotation.x = -Math.PI / 2;
      legendMesh.position.set(x, bedTop + KEY_H + 0.0004, z);
      group.add(legendMesh);
    });
  });

  // ------------------------------------------------------------------
  // Stripes + wordmark decal on the right of the deck
  // ------------------------------------------------------------------
  const decal = new THREE.Mesh(
    new THREE.PlaneGeometry(0.092, 0.0736),
    new THREE.MeshStandardMaterial({
      map: makeStripeDecal(),
      alphaTest: 0.5,
      roughness: 0.55,
      metalness: 0.05,
    })
  );
  decal.rotation.x = -Math.PI / 2;
  decal.position.set(0.098, DECK_Y + 0.0004, 0.004);
  group.add(decal);

  // ------------------------------------------------------------------
  // Rear ports (RF out + earphone), where the cable to the CRT plugs in
  // ------------------------------------------------------------------
  const portMaterial = new THREE.MeshStandardMaterial({ color: 0x3a3a3e, roughness: 0.5, metalness: 0.4 });
  const rfPort = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.012, 12), portMaterial);
  rfPort.rotation.x = Math.PI / 2;
  rfPort.position.set(-0.08, 0.028, -CASE_D / 2 - 0.004);
  group.add(rfPort);

  const earPort = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.011, 0.008), portMaterial);
  earPort.position.set(0.02, 0.028, -CASE_D / 2 - 0.002);
  group.add(earPort);

  return group;
}

/** Local-space position of the RF port, for cable routing. */
export const ZX_RF_PORT_LOCAL = new THREE.Vector3(-0.08, 0.028, -CASE_D / 2 - 0.01);