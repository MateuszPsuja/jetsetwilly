import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { makeCanvasTexture } from './materials';

/**
 * ZX Spectrum 48K "toaster": black case to the real 1982 leaflet
 * dimensions (233 x 144 mm, 30 mm at the raised rear strip), 40 low-profile
 * grey rubber keys in the
 * authentic 4x10 membrane layout (wider CAPS SHIFT, SYMBOL SHIFT and
 * BREAK/SPACE), the membrane printing on the deck (coloured function words,
 * cursor arrows, red secondary words between the rows), keycap legends, the
 * Sinclair stripe band (red, yellow, green, cyan) across the front-right
 * corner and the white "ZX Spectrum" wordmark on the rear strip.
 *
 * Local origin: centre of the case bottom; the keyboard faces +z.
 */

// Verified 48K key layout (4 rows x 10 keys; CAPS SHIFT bottom-left,
// SYMBOL SHIFT + SPACE bottom-right, ENTER row-3 right).
const KEY_ROWS: string[][] = [
  ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'],
  ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
  ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', 'ENTER'],
  ['CAPS', 'Z', 'X', 'C', 'V', 'B', 'N', 'M', 'SYMBOL', 'SPACE'],
];

// Keycap width factors in key units for the wide bottom-row keys.
const KEY_UNITS: Record<string, number> = {
  CAPS: 1.3,
  SYMBOL: 1.3,
  SPACE: 1.7,
};

// Keycap secondary legends: white words on the letter caps, red shifted
// symbols on the number caps (per the reference photo).
const KEY_SECONDARY: Record<string, string> = {
  Q: 'PLOT',
  W: 'DRAW',
  E: 'REM',
  R: 'RUN',
  T: 'RAND',
  Y: 'RETURN',
  U: 'IF',
  I: 'INPUT',
  O: 'POKE',
  P: 'PRINT',
  A: 'NEW',
  S: 'SAVE',
  D: 'DIM',
  F: 'FOR',
  G: 'GOTO',
  H: 'GOSUB',
  J: 'LOAD',
  K: 'LIST',
  L: 'LET',
  Z: 'COPY',
  X: 'CLEAR',
  C: 'CONT',
  V: 'CLS',
  B: 'BORDER',
  N: 'NEXT',
  M: 'PAUSE',
};

const NUMBER_SHIFTED: Record<string, string> = {
  '1': '!',
  '2': '@',
  '3': '#',
  '4': '$',
  '5': '%',
  '6': '&',
  '7': "'",
  '8': '(',
  '9': ')',
  '0': '_',
};

// The leaflet's 30 mm is the total height at the raised rear strip. The real
// case is not a uniform slab: a thin base carries the keyboard and a raised
// rear plateau carries the wordmark and vent slots, which keeps the front
// face slim (~17 mm) as in the reference photo.
const CASE_W = 0.233;
const CASE_D = 0.144;
const CASE_TOTAL_H = 0.027;
const CASE_BASE_H = 0.017;
// Rear region: ramp + narrow flat top (patent Figs. 1/2/6). No flat shelf on
// the deck: the deck rises diagonally into the rear strip.
const REAR_STRIP_D = 0.032;
const FOOT_H = 0.003;
const DECK_Y = FOOT_H + CASE_BASE_H; // top surface of the base (keyboard deck)
const CASE_TOP_Y = FOOT_H + CASE_TOTAL_H; // top of the rear plateau

// Key geometry from the US design patent (Des. 277,484) Fig. 4: landscape
// caps with generous gaps; the bottom row's wide keys absorb the extra span
// so all four rows keep the same outer edges.
const KEY_W = 0.015;
const KEY_H = 0.0035;
const KEY_D = 0.012;
const PITCH_X = 0.0205;
const PITCH_Z = 0.0205;
const KB_CENTRE_X = -0.004;
const KB_CENTRE_Z = 0.005;

const ATLAS_CELL_W = 64;
const ATLAS_CELL_H = 48;

// Deck-print plane: covers the exposed flat base top (in front of the rear
// plateau), inset past the rounded case edges so it never overhangs the rim.
const DECK_PLANE_W = CASE_W - 0.016;
const DECK_PLANE_Z0 = -CASE_D / 2 + REAR_STRIP_D;
const DECK_PLANE_D = CASE_D / 2 - 0.009 - DECK_PLANE_Z0;
const DECK_PLANE_CZ = (DECK_PLANE_Z0 + CASE_D / 2 - 0.009) / 2;
const DECK_CANVAS_W = 1536;
const DECK_CANVAS_H = 1024;

// Sinclair membrane palette.
const INK = {
  blue: '#3050d0',
  red: '#d82818',
  magenta: '#d840c0',
  green: '#28a838',
  cyan: '#28c8d8',
  yellow: '#f0c818',
  white: '#f0efe6',
};

type DeckGlyph = 'square' | 'arrowL' | 'arrowR' | 'arrowU' | 'arrowD';

interface DeckLegend {
  text?: string;
  glyph?: DeckGlyph;
  chip?: boolean;
  color: string;
  /** Deck-space position in metres (canvas top = rear of the deck). */
  x: number;
  /** z negative = toward the rear of the deck. */
  z: number;
}

interface DeckLegendInput {
  text?: string;
  glyph?: DeckGlyph;
  chip?: boolean;
  color: string;
  /** Deck-space offset from the owning key centre, in metres. */
  ox?: number;
  oz?: number;
}

// Deck bands relative to the owning key centre. The keycaps (14 mm deep on a
// 19.7 mm pitch) leave the inter-row bands open, so the red secondary words
// read there exactly as on the real membrane.
const ABOVE1 = -0.012;
const ABOVE2 = -0.008;
const BELOW = 0.0103;

// Deck legends transcribed from the reference photo of a real 48K.
function buildDeckLegends(): DeckLegend[] {
  const legends: DeckLegend[] = [];
  const add = (row: number, col: number, entry: DeckLegendInput): void => {
    legends.push({
      text: entry.text,
      glyph: entry.glyph,
      chip: entry.chip,
      color: entry.color,
      x: keyX(col, row) + (entry.ox ?? 0),
      z: keyZ(row) + (entry.oz ?? 0),
    });
  };

  // Row 0 (numbers): ink-colour words above 1-7 and 9; white function words
  // stacked under them; cursor arrows above 5-8; BLACK/DELETE chips over 0.
  add(0, 0, { text: 'BLUE', color: INK.blue, oz: ABOVE1 });
  add(0, 1, { text: 'RED', color: INK.red, oz: ABOVE1 });
  add(0, 2, { text: 'MAGENTA', color: INK.magenta, oz: ABOVE1 });
  add(0, 3, { text: 'GREEN', color: INK.green, oz: ABOVE1 });
  add(0, 4, { text: 'CYAN', color: INK.cyan, oz: ABOVE1 });
  add(0, 5, { text: 'YELLOW', color: INK.yellow, oz: ABOVE1 });
  add(0, 6, { text: 'WHITE', color: INK.white, oz: ABOVE1 });
  add(0, 8, { text: 'GRAPHICS', color: INK.white, oz: ABOVE1 });
  add(0, 9, { text: 'BLACK', color: INK.white, chip: true, oz: ABOVE1 });
  add(0, 0, { text: 'EDIT', color: INK.white, oz: ABOVE2 });
  add(0, 1, { text: 'CAPS LOCK', color: INK.white, oz: ABOVE2 });
  add(0, 2, { text: 'TRUE VIDEO', color: INK.white, oz: ABOVE2 });
  add(0, 3, { text: 'INV. VIDEO', color: INK.white, oz: ABOVE2 });
  add(0, 9, { text: 'DELETE', color: INK.white, chip: true, oz: ABOVE2 });
  add(0, 4, { glyph: 'arrowL', color: INK.white, oz: ABOVE2 });
  add(0, 5, { glyph: 'arrowR', color: INK.white, oz: ABOVE2 });
  add(0, 6, { glyph: 'arrowU', color: INK.white, oz: ABOVE2 });
  add(0, 7, { glyph: 'arrowD', color: INK.white, oz: ABOVE2 });

  // Row 0 below: red BASIC words in the open band between rows 0 and 1.
  const row0Below = [
    'DEF FN',
    'FN',
    'LINE',
    'OPEN #',
    'CLOSE #',
    'MOVE',
    'ERASE',
    'POINT',
    'CAT',
    'FORMAT',
  ];
  row0Below.forEach((text, c) => add(0, c, { text, color: INK.red, oz: BELOW }));

  // Row 1 (QWERTY): green keywords above.
  const row1Above = ['SIN', 'COS', 'TAN', 'INT', 'RND', 'STR$', 'CHR$', 'CODE', 'PEEK', 'TAB'];
  row1Above.forEach((text, c) => add(1, c, { text, color: INK.green, oz: ABOVE1 }));

  // Row 1 below: red keywords in the band between rows 1 and 2.
  const row1Below: [string, number][] = [
    ['ASN', 0],
    ['ACS', 1],
    ['ATN', 2],
    ['VERIFY', 3],
    ['MERGE', 4],
    ['IN', 8],
    ['OUT', 9],
  ];
  row1Below.forEach(([text, c]) => add(1, c, { text, color: INK.red, oz: BELOW }));
  add(1, 9, { text: '©', color: INK.red, ox: 0.0095, oz: BELOW });

  // Row 2 (ASDF): green keywords above A-L.
  const row2Above = ['READ', 'RESTORE', 'DATA', 'SGN', 'ABS', 'SQR', 'VAL', 'LEN', 'USR'];
  row2Above.forEach((text, c) => add(2, c, { text, color: INK.green, oz: ABOVE1 }));

  // Row 2 below: red secondary words in the band between rows 2 and 3.
  const row2Below: [string, number][] = [
    ['STOP', 0],
    ['NOT', 1],
    ['STEP', 2],
    ['TO', 3],
    ['THEN', 4],
    ['VAL $', 6],
    ['SCREEN $', 7],
  ];
  row2Below.forEach(([text, c]) => add(2, c, { text, color: INK.red, oz: BELOW }));

  // Row 3 (ZXCV): green keywords above Z-M.
  const row3Above = ['LN', 'EXP', 'L PRINT', 'L LIST', 'BIN', 'IN KEY$', 'PI'];
  row3Above.forEach((text, i) => add(3, i + 1, { text, color: INK.green, oz: ABOVE1 }));

  // Row 3 below: red keywords on the front deck plus ATTR near SYMBOL SHIFT.
  const row3Below = ['BEEP', 'INK', 'PAPER', 'FLASH', 'BRIGHT', 'OVER', 'INVERSE'];
  row3Below.forEach((text, i) => add(3, i + 1, { text, color: INK.red, oz: BELOW }));
  add(3, 8, { text: 'ATTR', color: INK.red, oz: BELOW });

  return legends;
}

function makeLegendAtlas(): THREE.CanvasTexture {
  return makeCanvasTexture(ATLAS_CELL_W * 10, ATLAS_CELL_H * 4, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    KEY_ROWS.forEach((row, r) => {
      row.forEach((legend, c) => {
        const cx = c * ATLAS_CELL_W + ATLAS_CELL_W / 2;
        const cy = r * ATLAS_CELL_H + ATLAS_CELL_H / 2;
        if (legend === 'CAPS') {
          ctx.fillStyle = '#efece2';
          ctx.font = 'bold 13px monospace';
          ctx.fillText('CAPS', cx, cy - 7);
          ctx.fillText('SHIFT', cx, cy + 8);
        } else if (legend === 'SYMBOL') {
          ctx.fillStyle = INK.red;
          ctx.font = 'bold 12px monospace';
          ctx.fillText('SYMBOL', cx, cy - 7);
          ctx.fillText('SHIFT', cx, cy + 8);
        } else if (legend === 'SPACE') {
          ctx.fillStyle = '#efece2';
          ctx.font = 'bold 11px monospace';
          ctx.fillText('BREAK', cx, cy - 7);
          ctx.fillText('SPACE', cx, cy + 8);
        } else if (legend === 'ENTER') {
          ctx.fillStyle = '#efece2';
          ctx.font = 'bold 12px monospace';
          ctx.fillText('ENTER', cx, cy + 1);
        } else if (NUMBER_SHIFTED[legend]) {
          ctx.fillStyle = '#efece2';
          ctx.font = 'bold 22px monospace';
          ctx.fillText(legend, cx - 7, cy - 3);
          ctx.fillStyle = INK.red;
          ctx.font = 'bold 12px monospace';
          ctx.fillText(NUMBER_SHIFTED[legend], cx + 12, cy + 13);
          if (['1', '2', '3', '4', '9', '0'].includes(legend)) {
            ctx.fillStyle = '#efece2';
            ctx.fillRect(cx + 9, cy - 20, 9, 9);
          }
        } else {
          ctx.fillStyle = '#efece2';
          ctx.font = 'bold 22px monospace';
          ctx.fillText(legend, cx, cy - 6);
          const secondary = KEY_SECONDARY[legend];
          if (secondary) {
            ctx.font = 'bold 10px monospace';
            ctx.fillText(secondary, cx, cy + 13);
          }
        }
      });
    });
  });
}

/** Deck-space (metres) -> deck canvas pixels. Canvas top = rear of the deck. */
function deckPx(x: number): number {
  return ((x + DECK_PLANE_W / 2) / DECK_PLANE_W) * DECK_CANVAS_W;
}
function deckPy(z: number): number {
  return ((z - DECK_PLANE_CZ + DECK_PLANE_D / 2) / DECK_PLANE_D) * DECK_CANVAS_H;
}

function drawGlyph(
  ctx: CanvasRenderingContext2D,
  glyph: DeckGlyph,
  cx: number,
  cy: number,
  size: number,
): void {
  const half = size / 2;
  ctx.beginPath();
  switch (glyph) {
    case 'square':
      ctx.rect(cx - half, cy - half, size, size);
      break;
    case 'arrowL':
      ctx.moveTo(cx - half, cy);
      ctx.lineTo(cx + half * 0.8, cy - half);
      ctx.lineTo(cx + half * 0.8, cy + half);
      break;
    case 'arrowR':
      ctx.moveTo(cx + half, cy);
      ctx.lineTo(cx - half * 0.8, cy - half);
      ctx.lineTo(cx - half * 0.8, cy + half);
      break;
    case 'arrowU':
      ctx.moveTo(cx, cy - half);
      ctx.lineTo(cx - half, cy + half * 0.8);
      ctx.lineTo(cx + half, cy + half * 0.8);
      break;
    case 'arrowD':
      ctx.moveTo(cx, cy + half);
      ctx.lineTo(cx - half, cy - half * 0.8);
      ctx.lineTo(cx + half, cy - half * 0.8);
      break;
  }
  ctx.closePath();
  ctx.fill();
}

function drawStripeBand(ctx: CanvasRenderingContext2D): void {
  // Four-stripe Sinclair band across the front-right corner, running from the
  // right edge down to the front edge (per the reference photo).
  // Inked slightly darker than the raw palette: the print sits in a lit pool
  // and full-brightness inks bloom harder than the matte photo.
  const stripes = ['#c02808', '#d8ac00', '#1c9428', '#1cb4c4'];
  ctx.save();
  ctx.translate(deckPx(0.094), deckPy(0.052));
  ctx.rotate((-47 * Math.PI) / 180);
  stripes.forEach((color, i) => {
    ctx.fillStyle = color;
    ctx.fillRect(-320, -60 + i * 30, 640, 27);
  });
  ctx.restore();
}

/** Wordmark + moulded vent slots for the raised rear plateau top. */
function makeRearStripTexture(): THREE.CanvasTexture {
  const STRIP_D = 0.013;
  const STRIP_CZ = -CASE_D / 2 + 0.007;
  return makeCanvasTexture(1024, 112, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const px = (x: number): number => ((x + DECK_PLANE_W / 2) / DECK_PLANE_W) * w;
    const py = (z: number): number => ((z - STRIP_CZ + STRIP_D / 2) / STRIP_D) * h;

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = INK.white;
    ctx.font = 'bold 40px Arial, sans-serif';
    ctx.fillText('ZX Spectrum', px(-0.107), py(STRIP_CZ));

    // Moulded vent slots, right of the wordmark.
    ctx.fillStyle = '#19191d';
    for (let i = 0; i < 5; i++) {
      ctx.fillRect(px(0.006 + i * 0.021), py(STRIP_CZ) - 13, 56, 26);
    }
    ctx.fillStyle = '#2c2c31';
    for (let i = 0; i < 5; i++) {
      ctx.fillRect(px(0.006 + i * 0.021), py(STRIP_CZ) - 13, 56, 4);
    }
  });
}

function makeDeckPrintTexture(): THREE.CanvasTexture {
  return makeCanvasTexture(DECK_CANVAS_W, DECK_CANVAS_H, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);

    // Membrane legends around and between the keys.
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const legend of buildDeckLegends()) {
      const cx = deckPx(legend.x);
      const cy = deckPy(legend.z);
      if (legend.glyph) {
        ctx.fillStyle = legend.color;
        drawGlyph(ctx, legend.glyph, cx, cy, 18);
      } else if (legend.text) {
        if (legend.chip) {
          ctx.font = 'bold 13px monospace';
          const width = ctx.measureText(legend.text).width + 12;
          ctx.fillStyle = INK.white;
          ctx.fillRect(cx - width / 2, cy - 10, width, 20);
          ctx.fillStyle = '#101013';
          ctx.fillText(legend.text, cx, cy + 1);
        } else {
          ctx.fillStyle = legend.color;
          ctx.font = 'bold 16px monospace';
          ctx.fillText(legend.text, cx, cy);
        }
      }
    }

    drawStripeBand(ctx);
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

/** X centre of the key at (row, col); the bottom row is left-aligned with the
 *  rows above and grows rightwards with its wider keycaps. */
// Bottom-row gap: the wide keys absorb the extra span so the bottom row keeps
// the same outer edges as the rows above (patent Fig. 4).
const BOTTOM_GAP =
  (9 * PITCH_X + KEY_W - KEY_ROWS[3].reduce((s, k) => s + (KEY_UNITS[k] ?? 1), 0) * KEY_W) / 9;

function keyX(col: number, row: number): number {
  if (row < 3) return KB_CENTRE_X + (col - 4.5) * PITCH_X;
  const leftEdge = KB_CENTRE_X - 4.5 * PITCH_X - KEY_W / 2;
  let x = leftEdge;
  for (let c = 0; c < col; c++) {
    x += (KEY_UNITS[KEY_ROWS[3][c]] ?? 1) * KEY_W + BOTTOM_GAP;
  }
  return x + ((KEY_UNITS[KEY_ROWS[3][col]] ?? 1) * KEY_W) / 2;
}

function keyZ(row: number): number {
  return KB_CENTRE_Z + (row - 1.5) * PITCH_Z;
}

export function createZxSpectrum(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'zx-spectrum';

  // ------------------------------------------------------------------
  // Case
  // ------------------------------------------------------------------
  const caseMaterial = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: makeCaseSpeckleTexture(),
    roughness: 0.78,
    metalness: 0.05,
  });
  const caseMesh = new THREE.Mesh(
    new RoundedBoxGeometry(CASE_W, CASE_BASE_H, CASE_D, 3, 0.007),
    caseMaterial,
  );
  caseMesh.position.y = FOOT_H + CASE_BASE_H / 2;
  caseMesh.castShadow = true;
  caseMesh.receiveShadow = true;
  group.add(caseMesh);

  // Rear strip: the deck ramps up diagonally into a narrow flat top that
  // carries the wordmark and vent slots (patent Figs. 1/2/6).
  const rampZ0 = -CASE_D / 2 + REAR_STRIP_D;
  const rampZ1 = rampZ0 - 0.018;
  const rampAngle = Math.atan2(CASE_TOTAL_H - CASE_BASE_H, 0.018);
  const rampMesh = new THREE.Mesh(new THREE.BoxGeometry(CASE_W, 0.024, 0.024), caseMaterial);
  rampMesh.rotation.x = -rampAngle;
  rampMesh.position.set(
    0,
    (DECK_Y + CASE_TOP_Y) / 2 - Math.cos(rampAngle) * 0.012,
    (rampZ0 + rampZ1) / 2 + Math.sin(rampAngle) * 0.012,
  );
  rampMesh.castShadow = true;
  rampMesh.receiveShadow = true;
  group.add(rampMesh);

  const rearTopMesh = new THREE.Mesh(new THREE.BoxGeometry(CASE_W, 0.024, 0.014), caseMaterial);
  rearTopMesh.position.set(0, CASE_TOP_Y - 0.012, -CASE_D / 2 + 0.007);
  rearTopMesh.castShadow = true;
  rearTopMesh.receiveShadow = true;
  group.add(rearTopMesh);

  const footMaterial = new THREE.MeshStandardMaterial({
    color: 0x101012,
    roughness: 0.95,
  });
  const footGeo = new THREE.CylinderGeometry(0.007, 0.007, FOOT_H, 12);
  for (const [fx, fz] of [
    [-0.095, -0.052],
    [0.095, -0.052],
    [-0.095, 0.052],
    [0.095, 0.052],
  ]) {
    const foot = new THREE.Mesh(footGeo, footMaterial);
    foot.position.set(fx, FOOT_H / 2, fz);
    group.add(foot);
  }

  // ------------------------------------------------------------------
  // 40 rubber keys + legends (keys sit directly on the case deck)
  // ------------------------------------------------------------------
  // Warm grey rubber. The albedo is deliberately below the photo's nominal
  // swatch: the screen-spill point light rakes the deck at ~0.3 m, so a
  // lighter albedo would clip to white and its bloom halo would wash out the
  // deck printing.
  const rubberMaterial = new THREE.MeshStandardMaterial({
    color: 0x5a5b53,
    roughness: 0.9,
    metalness: 0,
  });
  const keyGeoCache = new Map<number, RoundedBoxGeometry>();
  const keyGeometry = (units: number): RoundedBoxGeometry => {
    const cached = keyGeoCache.get(units);
    if (cached) return cached;
    const geo = new RoundedBoxGeometry(KEY_W * units, KEY_H, KEY_D, 2, 0.0015);
    keyGeoCache.set(units, geo);
    return geo;
  };

  const legendTexture = makeLegendAtlas();
  const legendMaterial = new THREE.MeshStandardMaterial({
    map: legendTexture,
    alphaTest: 0.5,
    roughness: 0.85,
    metalness: 0,
  });
  const legendGeoBase = new THREE.PlaneGeometry(0.013, 0.013);

  KEY_ROWS.forEach((row, r) => {
    row.forEach((legend, c) => {
      const x = keyX(c, r);
      const z = keyZ(r);
      const units = KEY_UNITS[legend] ?? 1;

      const key = new THREE.Mesh(keyGeometry(units), rubberMaterial);
      key.position.set(x, DECK_Y + KEY_H / 2, z);
      key.castShadow = true;
      key.receiveShadow = true;
      group.add(key);

      const legendGeo = legendGeoBase.clone();
      setAtlasCellUv(legendGeo, c, r);
      const legendMesh = new THREE.Mesh(legendGeo, legendMaterial);
      legendMesh.rotation.x = -Math.PI / 2;
      legendMesh.position.set(x, DECK_Y + KEY_H + 0.0004, z);
      group.add(legendMesh);
    });
  });

  // ------------------------------------------------------------------
  // Deck print: membrane legends, corner stripes, wordmark and rear vents
  // (one plane over the whole top face, transparent background so the case
  // shows through).
  // ------------------------------------------------------------------
  const deckPrint = new THREE.Mesh(
    new THREE.PlaneGeometry(DECK_PLANE_W, DECK_PLANE_D),
    new THREE.MeshStandardMaterial({
      map: makeDeckPrintTexture(),
      alphaTest: 0.4,
      roughness: 0.8,
      metalness: 0.02,
    }),
  );
  deckPrint.rotation.x = -Math.PI / 2;
  deckPrint.position.set(0, DECK_Y + 0.0004, DECK_PLANE_CZ);
  deckPrint.receiveShadow = true;
  group.add(deckPrint);

  // Wordmark + vent slots on the rear strip top.
  const rearStrip = new THREE.Mesh(
    new THREE.PlaneGeometry(DECK_PLANE_W, 0.013),
    new THREE.MeshStandardMaterial({
      map: makeRearStripTexture(),
      alphaTest: 0.4,
      roughness: 0.8,
      metalness: 0.02,
    }),
  );
  rearStrip.rotation.x = -Math.PI / 2;
  rearStrip.position.set(0, CASE_TOP_Y + 0.0004, -CASE_D / 2 + 0.007);
  group.add(rearStrip);

  // ------------------------------------------------------------------
  // Rear ports (RF out + earphone), where the cable to the CRT plugs in
  // ------------------------------------------------------------------
  const portMaterial = new THREE.MeshStandardMaterial({
    color: 0x3a3a3e,
    roughness: 0.5,
    metalness: 0.4,
  });
  const rfPort = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.01, 12), portMaterial);
  rfPort.rotation.x = Math.PI / 2;
  rfPort.position.set(-0.062, 0.015, -CASE_D / 2 - 0.003);
  group.add(rfPort);

  const earPort = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.008, 0.007), portMaterial);
  earPort.position.set(0.016, 0.015, -CASE_D / 2 - 0.002);
  group.add(earPort);

  return group;
}

/** Local-space position of the RF port, for cable routing. */
export const ZX_RF_PORT_LOCAL = new THREE.Vector3(-0.062, 0.015, -CASE_D / 2 - 0.008);

/** Textured matte black for the case: faint speckle like moulded plastic. */
function makeCaseSpeckleTexture(): THREE.CanvasTexture {
  return makeCanvasTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#0e0e11';
    ctx.fillRect(0, 0, w, h);
    let state = 777;
    const rand = (): number => {
      state = (state * 1664525 + 1013904223) >>> 0;
      return state / 4294967296;
    };
    ctx.globalAlpha = 0.06;
    for (let i = 0; i < 2200; i++) {
      ctx.fillStyle = rand() > 0.5 ? '#2e2e33' : '#0a0a0c';
      ctx.fillRect(rand() * w, rand() * h, 1, 1);
    }
    ctx.globalAlpha = 1;
  });
}
