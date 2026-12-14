import * as THREE from 'three';

/** Deterministic pseudo-random generator so textures look the same every load. */
export function makeRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export function makeCanvasTexture(
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas context unavailable');
  draw(ctx, width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function drawWoodGrain(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  base: string,
  dark: string,
  light: string,
  seed: number,
  plankRows: number
): void {
  const rand = makeRandom(seed);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, w, h);

  const rowH = h / plankRows;
  for (let row = 0; row < plankRows; row++) {
    const y0 = row * rowH;
    // Per-plank tint variation.
    ctx.fillStyle = rand() > 0.5 ? light : dark;
    ctx.globalAlpha = 0.05 + rand() * 0.06;
    ctx.fillRect(0, y0, w, rowH);
    ctx.globalAlpha = 1;

    // Grain lines running along the plank.
    const lines = 26;
    for (let i = 0; i < lines; i++) {
      const y = y0 + rand() * rowH;
      const amplitude = 1.5 + rand() * 3;
      const freq = 0.008 + rand() * 0.02;
      const phase = rand() * Math.PI * 2;
      ctx.beginPath();
      for (let x = 0; x <= w; x += 8) {
        const yy = y + Math.sin(x * freq + phase) * amplitude;
        if (x === 0) ctx.moveTo(x, yy);
        else ctx.lineTo(x, yy);
      }
      ctx.strokeStyle = rand() > 0.72 ? light : dark;
      ctx.globalAlpha = 0.05 + rand() * 0.1;
      ctx.lineWidth = 0.6 + rand() * 1.4;
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // Knots.
    if (rand() > 0.55) {
      const kx = rand() * w;
      const ky = y0 + rowH * (0.3 + rand() * 0.4);
      for (let r = 7; r > 1; r -= 2) {
        ctx.beginPath();
        ctx.ellipse(kx, ky, r * 1.6, r, 0.3, 0, Math.PI * 2);
        ctx.strokeStyle = dark;
        ctx.globalAlpha = 0.12;
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }

    // Plank seam.
    ctx.fillStyle = dark;
    ctx.globalAlpha = 0.5;
    ctx.fillRect(0, y0, w, 1.5);
    ctx.globalAlpha = 1;
  }
}

/** Dark stained floorboards, dimmed for the night-time den. */
export function makeFloorTexture(): THREE.CanvasTexture {
  const texture = makeCanvasTexture(512, 512, (ctx, w, h) => {
    drawWoodGrain(ctx, w, h, '#4a3019', '#241505', '#5f3f22', 1337, 6);
    // Vertical butt joints, offset per row.
    const rand = makeRandom(99);
    const rowH = h / 6;
    ctx.fillStyle = '#1a0e04';
    ctx.globalAlpha = 0.55;
    for (let row = 0; row < 6; row++) {
      const joints = 2;
      for (let j = 0; j < joints; j++) {
        const x = ((row * 0.37 + j * 0.5 + rand() * 0.2) % 1) * w;
        ctx.fillRect(x, row * rowH, 1.5, rowH);
      }
    }
    ctx.globalAlpha = 1;
  });
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

/** Smoother, finer-grained wood for the desk top. */
export function makeDeskWoodTexture(): THREE.CanvasTexture {
  return makeCanvasTexture(512, 512, (ctx, w, h) => {
    drawWoodGrain(ctx, w, h, '#3f2814', '#1e1108', '#553722', 4242, 1);
  });
}

/** Dark walnut veneer for the console TV cabinet (single slab, no planks). */
export function makeWalnutTexture(): THREE.CanvasTexture {
  return makeCanvasTexture(512, 512, (ctx, w, h) => {
    drawWoodGrain(ctx, w, h, '#33200f', '#170d05', '#4a2f1a', 8181, 1);
  });
}

/** Dark amber-charcoal plaster for the den walls. */
export function makeDarkPlasterTexture(): THREE.CanvasTexture {
  const texture = makeCanvasTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#2b211a';
    ctx.fillRect(0, 0, w, h);
    const rand = makeRandom(2024);
    // Faint trowel sweeps.
    ctx.globalAlpha = 0.05;
    for (let i = 0; i < 60; i++) {
      const y = rand() * h;
      const amp = 4 + rand() * 10;
      const freq = 0.01 + rand() * 0.02;
      ctx.beginPath();
      for (let x = 0; x <= w; x += 8) {
        const yy = y + Math.sin(x * freq + rand() * 6) * amp * 0.2;
        if (x === 0) ctx.moveTo(x, yy);
        else ctx.lineTo(x, yy);
      }
      ctx.strokeStyle = rand() > 0.5 ? '#3a2d22' : '#1d1610';
      ctx.lineWidth = 6 + rand() * 14;
      ctx.stroke();
    }
    // Plaster speckle.
    ctx.globalAlpha = 0.05;
    for (let i = 0; i < 1400; i++) {
      ctx.fillStyle = rand() > 0.5 ? '#000000' : '#6b5844';
      ctx.fillRect(rand() * w, rand() * h, 1, 1);
    }
    ctx.globalAlpha = 1;
  });
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

// ------------------------------------------------------------------
// Shared 2D helpers
// ------------------------------------------------------------------

/** Deterministic alpha-scuffed strokes hugging a rect's edges (edge wear). */
function drawEdgeWear(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  seed: number,
  color: string,
  count: number
): void {
  const rand = makeRandom(seed);
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  for (let i = 0; i < count; i++) {
    const edge = Math.floor(rand() * 4);
    const t = rand();
    const len = 6 + rand() * 26;
    const inset = rand() * 5;
    ctx.globalAlpha = 0.08 + rand() * 0.16;
    ctx.lineWidth = 1 + rand() * 2;
    ctx.beginPath();
    if (edge === 0) {
      const px = x + t * w;
      ctx.moveTo(px, y + inset);
      ctx.lineTo(px + len * 0.3 * (rand() > 0.5 ? 1 : -1), y + inset + len * 0.25);
    } else if (edge === 1) {
      const px = x + t * w;
      ctx.moveTo(px, y + h - inset);
      ctx.lineTo(px + len * 0.3, y + h - inset - len * 0.25);
    } else if (edge === 2) {
      const py = y + t * h;
      ctx.moveTo(x + inset, py);
      ctx.lineTo(x + inset + len * 0.25, py + len * 0.3);
    } else {
      const py = y + t * h;
      ctx.moveTo(x + w - inset, py);
      ctx.lineTo(x + w - inset - len * 0.25, py + len * 0.3);
    }
    ctx.stroke();
  }
  ctx.restore();
}

// ------------------------------------------------------------------
// Matrix rain: procedural stroke cells, never font glyphs (jsdom runs
// under @napi-rs/canvas, where exotic glyph fonts are unreliable).
// ------------------------------------------------------------------

const RAIN_LEAD = '#9dffa0';
const RAIN_BRIGHT: readonly [number, number, number] = [0, 184, 0];
const RAIN_DIM: readonly [number, number, number] = [0, 77, 0];

function mixRainColor(t: number): string {
  // Eased fade: mid-stream cells stay closer to the bright green and only
  // the tail falls to the dim end, so streams read at desk-viewing distance.
  const e = Math.pow(t, 1.35);
  const r = Math.round(RAIN_BRIGHT[0] + (RAIN_DIM[0] - RAIN_BRIGHT[0]) * e);
  const g = Math.round(RAIN_BRIGHT[1] + (RAIN_DIM[1] - RAIN_BRIGHT[1]) * e);
  const b = Math.round(RAIN_BRIGHT[2] + (RAIN_DIM[2] - RAIN_BRIGHT[2]) * e);
  return `rgb(${r}, ${g}, ${b})`;
}

/**
 * One glyph cell: 2-4 deterministic mini-strokes on a 4x4 subgrid
 * (verticals, horizontals, diagonals, hooks) that read as falling
 * katakana-ish glyphs without depending on font coverage.
 */
function drawRainCell(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  rand: () => number
): void {
  const u = size / 4;
  const strokes = 3 + Math.floor(rand() * 3);
  ctx.lineWidth = Math.max(1, size * 0.18);
  ctx.lineCap = 'round';
  for (let s = 0; s < strokes; s++) {
    const kind = Math.floor(rand() * 4);
    ctx.beginPath();
    if (kind === 0) {
      const x = cx + (Math.floor(rand() * 3) - 1) * u;
      ctx.moveTo(x, cy - u * 1.7);
      ctx.lineTo(x, cy + u * 1.7);
    } else if (kind === 1) {
      const y = cy + (Math.floor(rand() * 3) - 1) * u;
      ctx.moveTo(cx - u * 1.7, y);
      ctx.lineTo(cx + u * 1.7, y);
    } else if (kind === 2) {
      const dir = rand() > 0.5 ? 1 : -1;
      ctx.moveTo(cx - u * 1.5 * dir, cy - u * 1.5);
      ctx.lineTo(cx + u * 1.5 * dir, cy + u * 1.5);
    } else {
      const x = cx + (Math.floor(rand() * 3) - 1) * u;
      const dir = rand() > 0.5 ? 1 : -1;
      ctx.moveTo(x, cy - u * 1.7);
      ctx.lineTo(x, cy + u * 1.7);
      ctx.moveTo(x, cy + u * 0.3);
      ctx.lineTo(x + u * 1.5 * dir, cy + u * 1.6);
    }
    ctx.stroke();
  }
}

/**
 * Falling glyph streams: per-column streams with a bright `#9dffa0` leading
 * cell and a `#00b800 -> #004d00` fading trail on black. `density` (0-1) is
 * the fraction of columns carrying a stream; fully deterministic via `seed`.
 */
function drawMatrixRain(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  seed: number,
  density: number
): void {
  const rand = makeRandom(seed);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.fillStyle = '#000000';
  ctx.fillRect(x, y, w, h);

  const cell = Math.max(5, Math.min(18, Math.round(h / 26)));
  const cols = Math.ceil(w / cell);
  const rows = Math.ceil(h / cell);
  const maxLen = Math.max(4, Math.round(rows * 0.8));

  for (let c = 0; c < cols; c++) {
    if (rand() > density) continue;
    const len = Math.max(3, Math.round(maxLen * (0.35 + rand() * 0.65)));
    // Heads may start above the strip so streams flow in from the top edge.
    const head = Math.floor(rand() * (rows + len));
    const cx = x + c * cell + cell / 2;
    for (let j = 0; j < len; j++) {
      const row = head - j;
      if (row < 0 || row >= rows) continue;
      // Glyphs are stroked, so the stream colour must land on strokeStyle.
      ctx.strokeStyle = j === 0 ? RAIN_LEAD : mixRainColor(j / (len - 1));
      drawRainCell(ctx, cx, y + row * cell + cell / 2, cell * 0.8, rand);
    }
  }
  ctx.restore();
}

// ------------------------------------------------------------------
// Cassette tape + Matrix game case
// ------------------------------------------------------------------

/** Plane sizes (metres) shared by the tape prop and the texture factories. */
export const CASSETTE_LABEL_PLANE = { w: 0.094, h: 0.062 } as const;
export const CASSETTE_DECK_PLANE = { w: 0.09, h: 0.056 } as const;

/** Centre-to-centre distance from the tape centre to each reel window (m). */
const REEL_OFFSET_M = 0.0205;
/** Reel window radius on the label plane (m); circular, as on real cassettes. */
const REEL_WINDOW_R_M = 0.0085;
/** Centre tape-path window between the reels (m). */
const CENTRE_WINDOW_W_M = 0.0118;
const CENTRE_WINDOW_H_M = 0.0064;

/**
 * Cassette tape label, modelled on a Sinclair companion-cassette sticker:
 * black label with chamfered top-right corner, green Matrix printing —
 * small print top-left, green logo block top-right, SIDE A / 48K at the
 * hub line, bold caption along the bottom and a narrow rain strip down the
 * left edge. Circular reel windows and a centre tape-path window are cut
 * out as alpha holes so the reel deck beneath shows through.
 */
export function makeCassetteLabelTexture(): THREE.CanvasTexture {
  return makeCanvasTexture(512, 352, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const lx = 10;
    const ly = 10;
    const lw = w - 20;
    const lh = h - 20;
    const chamfer = 36;

    const labelPath = (): void => {
      ctx.beginPath();
      ctx.moveTo(lx, ly);
      ctx.lineTo(lx + lw - chamfer, ly);
      ctx.lineTo(lx + lw, ly + chamfer);
      ctx.lineTo(lx + lw, ly + lh);
      ctx.lineTo(lx, ly + lh);
      ctx.closePath();
    };

    // Label base: black sticker, slightly darker than the shell.
    labelPath();
    ctx.fillStyle = '#0b0d0b';
    ctx.fill();

    ctx.save();
    labelPath();
    ctx.clip();

    // Narrow matrix-rain strip down the left edge.
    drawMatrixRain(ctx, lx + 6, ly + 8, 26, lh - 16, 4242, 1);

    // Small print, top-left.
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = '12px monospace';
    ctx.fillStyle = '#4a8a55';
    ctx.fillText('SOFTWARE BY MORPHEUS', lx + 40, ly + 24);
    ctx.fillText('(C) 1999 ZION SOFTWARE LTD', lx + 40, ly + 40);

    // Green logo block, top-right (kept clear of the chamfer).
    const bx = 306;
    const by = 22;
    const bw = 164;
    const bh = 60;
    ctx.fillStyle = '#00c832';
    ctx.fillRect(bx, by, bw, bh);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#05130a';
    ctx.font = 'bold 24px monospace';
    ctx.fillText('THE MATRIX', bx + bw / 2, by + 24);
    ctx.font = '11px monospace';
    ctx.fillText('COMPANION CASSETTE', bx + bw / 2, by + 46);

    // Side and capacity at the hub line.
    ctx.fillStyle = '#7ddf87';
    ctx.font = 'bold 26px monospace';
    ctx.textAlign = 'left';
    ctx.fillText('SIDE A', lx + 40, h / 2);
    ctx.textAlign = 'right';
    ctx.fillText('48K', lx + lw - 16, h / 2);

    // Bold caption along the bottom.
    ctx.textAlign = 'center';
    ctx.font = 'bold 19px monospace';
    ctx.fillStyle = '#9dffa0';
    ctx.fillText('FOLLOW THE WHITE RABBIT: LOAD """', w / 2, ly + lh - 26);

    // Hairline green border.
    labelPath();
    ctx.strokeStyle = 'rgba(0, 255, 65, 0.3)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.restore();

    // Reel windows: circular alpha holes; centre tape-path window between.
    const winR = (REEL_WINDOW_R_M / CASSETTE_LABEL_PLANE.w) * w;
    const winOff = (REEL_OFFSET_M / CASSETTE_LABEL_PLANE.w) * w;
    const cW = (CENTRE_WINDOW_W_M / CASSETTE_LABEL_PLANE.w) * w;
    const cH = (CENTRE_WINDOW_H_M / CASSETTE_LABEL_PLANE.h) * h;
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    for (const wx of [w / 2 - winOff, w / 2 + winOff]) {
      ctx.beginPath();
      ctx.arc(wx, h / 2, winR, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillRect(w / 2 - cW / 2, h / 2 - cH / 2, cW, cH);
    ctx.restore();

    // Window rims.
    ctx.strokeStyle = 'rgba(0, 255, 65, 0.22)';
    ctx.lineWidth = 2;
    for (const wx of [w / 2 - winOff, w / 2 + winOff]) {
      ctx.beginPath();
      ctx.arc(wx, h / 2, winR, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.strokeRect(w / 2 - cW / 2, h / 2 - cH / 2, cW, cH);

    // Edge wear.
    drawEdgeWear(ctx, lx, ly, lw, lh, 88, 'rgba(150, 180, 150, 0.5)', 22);
  });
}

/**
 * Reel deck seen through the label's windows: dark deck with two black
 * toothed hubs over faint tape windings, and a tape-path band behind the
 * centre window. Purely texture — the hubs are a few px on screen at camera
 * distance, so no extra geometry.
 */
export function makeReelDeckTexture(): THREE.CanvasTexture {
  return makeCanvasTexture(512, 320, (ctx, w, h) => {
    ctx.fillStyle = '#141416';
    ctx.fillRect(0, 0, w, h);

    const rand = makeRandom(5150);
    ctx.globalAlpha = 0.05;
    for (let i = 0; i < 500; i++) {
      ctx.fillStyle = rand() > 0.5 ? '#26262a' : '#0c0c0e';
      ctx.fillRect(rand() * w, rand() * h, 1, 1);
    }
    ctx.globalAlpha = 1;

    const cy = h / 2;
    const hubOff = (REEL_OFFSET_M / CASSETTE_DECK_PLANE.w) * w;
    // Tape-path band behind the centre window, with pressure-pad ridges.
    const bandW = (CENTRE_WINDOW_W_M / CASSETTE_DECK_PLANE.w) * w + 24;
    const bandH = (CENTRE_WINDOW_H_M / CASSETTE_DECK_PLANE.h) * h + 16;
    ctx.fillStyle = '#3c3c40';
    ctx.fillRect(w / 2 - bandW / 2, cy - bandH / 2, bandW, bandH);
    ctx.fillStyle = 'rgba(12, 12, 14, 0.6)';
    for (let x = w / 2 - bandW / 2 + 4; x < w / 2 + bandW / 2 - 4; x += 6) {
      ctx.fillRect(x, cy - bandH / 2 + 3, 2, bandH - 6);
    }

    // Unequal windings: the left reel still carries more tape.
    for (const [dx, r] of [
      [-hubOff, 48],
      [hubOff, 40],
    ]) {
      const cx = w / 2 + dx;
      // Tape windings with subtle concentric texture.
      ctx.fillStyle = '#2a211a';
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(10, 8, 6, 0.5)';
      ctx.lineWidth = 1.5;
      for (let rr = r - 5; rr > 30; rr -= 6) {
        ctx.beginPath();
        ctx.arc(cx, cy, rr, 0, Math.PI * 2);
        ctx.stroke();
      }
      // Faint sheen arc across the windings.
      ctx.strokeStyle = 'rgba(200, 210, 220, 0.08)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, cy, r - 8, -2.4, -1.2);
      ctx.stroke();
      // Black toothed hub: 12-tooth gear silhouette.
      ctx.fillStyle = '#0a0a0c';
      ctx.beginPath();
      const teeth = 12;
      for (let t = 0; t < teeth * 2; t++) {
        const a = (t * Math.PI) / teeth;
        const rr = t % 2 === 0 ? 27 : 21;
        const px = cx + Math.cos(a) * rr;
        const py = cy + Math.sin(a) * rr;
        if (t === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      // Hub rim highlight + centre hole.
      ctx.strokeStyle = 'rgba(160, 170, 160, 0.25)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(cx, cy, 27, -2.6, -0.6);
      ctx.stroke();
      ctx.fillStyle = '#050506';
      ctx.beginPath();
      ctx.arc(cx, cy, 8, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

/**
 * Matrix game case cover insert: dense procedural rain on black, a glowing
 * "THE MATRIX" title block over a soft dark pool, dimmer subtitle, thin
 * green frame border and corner wear.
 */
export function makeMatrixCaseCoverTexture(): THREE.CanvasTexture {
  // Matches the 0.054 x 0.082 m portrait insert ratio.
  return makeCanvasTexture(340, 512, (ctx, w, h) => {
    drawMatrixRain(ctx, 0, 0, w, h, 19990331, 0.92);

    // Soft dark pool hugging the title block (squashed ellipse) so the print
    // stays readable without swallowing the rain field around it.
    ctx.save();
    ctx.translate(w / 2, h * 0.5);
    ctx.scale(1, 0.5);
    const pool = ctx.createRadialGradient(0, 0, 20, 0, 0, w * 0.36);
    pool.addColorStop(0, 'rgba(0, 10, 3, 0.8)');
    pool.addColorStop(0.6, 'rgba(0, 10, 3, 0.42)');
    pool.addColorStop(1, 'rgba(0, 10, 3, 0)');
    ctx.fillStyle = pool;
    ctx.fillRect(-w, -w, w * 2, w * 2);
    ctx.restore();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 40px monospace';
    ctx.shadowColor = '#00ff41';
    ctx.shadowBlur = 24;
    ctx.fillStyle = '#00ff41';
    ctx.fillText('THE MATRIX', w / 2, h * 0.44);
    ctx.shadowBlur = 0;

    ctx.font = '16px monospace';
    ctx.fillStyle = '#2f9e44';
    ctx.fillText('FOLLOW THE WHITE RABBIT', w / 2, h * 0.565);

    // Thin frame border.
    ctx.strokeStyle = 'rgba(0, 255, 65, 0.5)';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(12, 12, w - 24, h - 24);

    drawEdgeWear(ctx, 6, 6, w - 12, h - 12, 6161, 'rgba(120, 255, 140, 0.4)', 30);
  });
}

export interface GameBoxDesign {
  title: string;
  subtitle: string;
  bg: string;
  accent: string;
  ink: string;
}

/** Front cover of an invented 1980s software box. */
export function makeGameBoxFrontTexture(design: GameBoxDesign): THREE.CanvasTexture {
  return makeCanvasTexture(256, 320, (ctx, w, h) => {
    ctx.fillStyle = design.bg;
    ctx.fillRect(0, 0, w, h);

    // Diagonal accent band.
    ctx.save();
    ctx.translate(w / 2, h * 0.42);
    ctx.rotate((-18 * Math.PI) / 180);
    ctx.fillStyle = design.accent;
    ctx.globalAlpha = 0.85;
    ctx.fillRect(-w, -26, w * 2, 52);
    ctx.globalAlpha = 1;
    ctx.restore();

    // Cheap starfield / grid texture.
    const rand = makeRandom(design.title.length * 977 + 13);
    ctx.globalAlpha = 0.12;
    for (let i = 0; i < 220; i++) {
      ctx.fillStyle = rand() > 0.5 ? '#ffffff' : '#000000';
      ctx.fillRect(rand() * w, rand() * h, 2, 2);
    }
    ctx.globalAlpha = 1;

    // Title block.
    ctx.textAlign = 'center';
    ctx.fillStyle = design.ink;
    ctx.font = 'bold 34px monospace';
    const words = design.title.split(' ');
    words.forEach((word, i) => {
      ctx.fillText(word, w / 2, 64 + i * 40);
    });

    // Pixel motif: a little rocket / sprite block.
    const px = 10;
    const ox = w / 2 - 4 * px;
    const oy = h - 150;
    const sprite = [
      '..11..',
      '.1221.',
      '.1221.',
      '112211',
      '1.22.1',
      '..33..',
      '.3..3.',
    ];
    const colors: Record<string, string> = {
      '1': design.accent,
      '2': design.ink,
      '3': '#e8e2d0',
    };
    sprite.forEach((row, ry) => {
      for (let rx = 0; rx < row.length; rx++) {
        const c = colors[row[rx]];
        if (c) {
          ctx.fillStyle = c;
          ctx.fillRect(ox + rx * px, oy + ry * px, px, px);
        }
      }
    });

    // Subtitle + fake publisher strip.
    ctx.fillStyle = design.ink;
    ctx.font = '16px monospace';
    ctx.fillText(design.subtitle, w / 2, h - 44);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.fillRect(0, h - 26, w, 26);
    ctx.fillStyle = '#d8cfb8';
    ctx.font = '12px monospace';
    ctx.fillText('HOME SOFTWARE · 1984', w / 2, h - 9);

    // Wear along the edges.
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.4)';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, w - 4, h - 4);
  });
}

/** Thin spine label for the same invented box. */
export function makeGameBoxSpineTexture(design: GameBoxDesign): THREE.CanvasTexture {
  return makeCanvasTexture(64, 320, (ctx, w, h) => {
    ctx.fillStyle = design.bg;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = design.accent;
    ctx.globalAlpha = 0.8;
    ctx.fillRect(0, 0, w, 40);
    ctx.globalAlpha = 1;
    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.textAlign = 'center';
    ctx.fillStyle = design.ink;
    ctx.font = 'bold 26px monospace';
    ctx.fillText(design.title, 0, 9);
    ctx.restore();
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.4)';
    ctx.lineWidth = 3;
    ctx.strokeRect(1.5, 1.5, w - 3, h - 3);
  });
}

/**
 * Wall art poster above the TV: chrome wordmark over a flame arc with a small
 * pixel Willy sprite. Invented artwork, no real trademarks.
 */
export function makeWallArtTexture(): THREE.CanvasTexture {
  return makeCanvasTexture(512, 384, (ctx, w, h) => {
    // Deep night background with a warm vignette.
    ctx.fillStyle = '#120d14';
    ctx.fillRect(0, 0, w, h);
    const bgGlow = ctx.createRadialGradient(w / 2, h * 0.62, 20, w / 2, h * 0.62, w * 0.62);
    bgGlow.addColorStop(0, 'rgba(90, 40, 18, 0.55)');
    bgGlow.addColorStop(1, 'rgba(18, 13, 20, 0)');
    ctx.fillStyle = bgGlow;
    ctx.fillRect(0, 0, w, h);

    // Flame arc: layered arcs in red/orange/yellow.
    const cx = w / 2;
    const cy = h * 0.78;
    const flameColors = ['#7a1608', '#c23a10', '#f07a18', '#f6c243'];
    flameColors.forEach((color, i) => {
      const radius = 150 - i * 26;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, Math.PI * 1.08, Math.PI * 1.92);
      ctx.strokeStyle = color;
      ctx.lineWidth = 26 - i * 5;
      ctx.lineCap = 'round';
      ctx.globalAlpha = 0.9;
      ctx.stroke();
    });
    ctx.globalAlpha = 1;

    // Chrome wordmark: vertical metal gradient with a dark bevel shadow.
    const chrome = ctx.createLinearGradient(0, h * 0.3, 0, h * 0.62);
    chrome.addColorStop(0, '#f8f8fc');
    chrome.addColorStop(0.42, '#c8ccd8');
    chrome.addColorStop(0.5, '#5a6070');
    chrome.addColorStop(0.58, '#e8ecf4');
    chrome.addColorStop(1, '#9aa0b0');
    ctx.textAlign = 'center';
    ctx.font = 'bold 64px monospace';
    ctx.fillStyle = '#000000';
    ctx.globalAlpha = 0.65;
    ctx.fillText('JET SET', cx + 4, h * 0.42 + 4);
    ctx.fillText('WILLY', cx + 4, h * 0.58 + 4);
    ctx.globalAlpha = 1;
    ctx.fillStyle = chrome;
    ctx.fillText('JET SET', cx, h * 0.42);
    ctx.fillText('WILLY', cx, h * 0.58);
    ctx.strokeStyle = 'rgba(20, 16, 24, 0.8)';
    ctx.lineWidth = 2;
    ctx.strokeText('JET SET', cx, h * 0.42);
    ctx.strokeText('WILLY', cx, h * 0.58);

    // Small pixel Willy sprite, bottom right of the poster.
    const px = 6;
    const ox = w - 96;
    const oy = h - 96;
    const sprite = [
      '..1111..',
      '.122221.',
      '.122221.',
      '..1111..',
      '.333333.',
      '33333333',
      '3.3333.3',
      '..4444..',
      '..4444..',
      '..4..4..',
      '..4..4..',
      '.55..55.',
    ];
    const colors: Record<string, string> = {
      '1': '#e8b888',
      '2': '#3a2a1a',
      '3': '#e8e2d0',
      '4': '#28407a',
      '5': '#1a1a1a',
    };
    sprite.forEach((row, ry) => {
      for (let rx = 0; rx < row.length; rx++) {
        const c = colors[row[rx]];
        if (c) {
          ctx.fillStyle = c;
          ctx.fillRect(ox + rx * px, oy + ry * px, px, px);
        }
      }
    });

    // Thin frame border baked into the print.
    ctx.strokeStyle = '#3a2f28';
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, w - 8, h - 8);
  });
}

/** Small framed picture for the side wall: a pixel sunset over the mansion. */
export function makeFramedArtTexture(): THREE.CanvasTexture {
  return makeCanvasTexture(256, 192, (ctx, w, h) => {
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#2c1a3e');
    sky.addColorStop(0.55, '#8a3a2a');
    sky.addColorStop(0.8, '#e8934a');
    sky.addColorStop(1, '#f6c87a');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);
    // Sun.
    ctx.fillStyle = '#ffd98a';
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.72, 18, 0, Math.PI * 2);
    ctx.fill();
    // Mansion silhouette.
    ctx.fillStyle = '#1a1220';
    ctx.fillRect(w * 0.18, h * 0.52, w * 0.64, h * 0.48);
    ctx.fillRect(w * 0.3, h * 0.36, w * 0.14, h * 0.2);
    ctx.fillRect(w * 0.58, h * 0.42, w * 0.12, h * 0.14);
    // Lit windows.
    ctx.fillStyle = '#f6c243';
    ctx.fillRect(w * 0.26, h * 0.62, 10, 12);
    ctx.fillRect(w * 0.48, h * 0.6, 10, 12);
    ctx.fillRect(w * 0.68, h * 0.66, 10, 12);
  });
}

/**
 * Single fiddle-leaf fig leaf as an alpha cutout: broad rounded blade with a
 * narrow base and a wide, slightly wavy tip, deep green with a lighter midrib
 * and veins, darker edge. Tip points up, stem end at the bottom.
 */
export function makeFiddleLeafTexture(): THREE.CanvasTexture {
  return makeCanvasTexture(128, 192, (ctx, w, h) => {
    const cx = w / 2;
    const outline = () => {
      ctx.beginPath();
      ctx.moveTo(cx, h - 3);
      // Left edge: narrow base swelling into the broad blade.
      ctx.bezierCurveTo(cx - 22, h - 18, cx - 36, h - 44, cx - 38, h - 74);
      ctx.bezierCurveTo(cx - 40, h - 100, cx - 50, h - 112, cx - 50, h - 138);
      // Wavy tip lobes, left to right.
      ctx.quadraticCurveTo(cx - 50, h - 158, cx - 34, h - 164);
      ctx.quadraticCurveTo(cx - 27, h - 168, cx - 22, h - 160);
      ctx.quadraticCurveTo(cx - 13, h - 178, cx, h - 182);
      ctx.quadraticCurveTo(cx + 13, h - 178, cx + 22, h - 160);
      ctx.quadraticCurveTo(cx + 27, h - 168, cx + 34, h - 164);
      ctx.quadraticCurveTo(cx + 50, h - 158, cx + 50, h - 138);
      // Right edge back down to the base.
      ctx.bezierCurveTo(cx + 50, h - 112, cx + 40, h - 100, cx + 38, h - 74);
      ctx.bezierCurveTo(cx + 36, h - 44, cx + 22, h - 18, cx, h - 3);
      ctx.closePath();
    };

    // Blade fill: deep green gradient, darker base to fresher tip.
    outline();
    const fill = ctx.createLinearGradient(0, h, 0, 0);
    fill.addColorStop(0, '#1f3f1d');
    fill.addColorStop(0.55, '#265023');
    fill.addColorStop(1, '#2c5c27');
    ctx.fillStyle = fill;
    ctx.fill();

    // Clipped interior detailing.
    ctx.save();
    outline();
    ctx.clip();

    // Side veins fanning up and out from the midrib.
    const rand = makeRandom(777);
    ctx.strokeStyle = 'rgba(104, 134, 84, 0.4)';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 9; i++) {
      const y0 = h - 24 - i * 18;
      const reach = 20 + rand() * 18;
      for (const dir of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(cx, y0);
        ctx.quadraticCurveTo(
          cx + dir * reach * 0.6,
          y0 - 8 - rand() * 6,
          cx + dir * reach,
          y0 - 16 - rand() * 8
        );
        ctx.stroke();
      }
    }

    // Midrib: lighter, tapering toward the tip.
    ctx.strokeStyle = 'rgba(118, 148, 98, 0.6)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx, h - 6);
    ctx.quadraticCurveTo(cx - 1.5, h * 0.5, cx, 14);
    ctx.stroke();

    // Faint sheen blotches for the waxy leaf surface.
    ctx.globalAlpha = 0.08;
    for (let i = 0; i < 26; i++) {
      ctx.fillStyle = rand() > 0.5 ? '#48683a' : '#152f14';
      const rx = 6 + rand() * 14;
      ctx.beginPath();
      ctx.ellipse(
        16 + rand() * (w - 32),
        20 + rand() * (h - 40),
        rx,
        rx * 0.5,
        rand() * Math.PI,
        0,
        Math.PI * 2
      );
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.restore();

    // Slightly darker edge.
    outline();
    ctx.strokeStyle = 'rgba(16, 38, 15, 0.85)';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Short stem stub below the blade.
    ctx.strokeStyle = '#35522b';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx, h - 6);
    ctx.lineTo(cx, h - 1);
    ctx.stroke();
  });
}

/**
 * Single-stroke neon glyphs for the Sinclair-style wordmark: blocky lowercase
 * letterforms on a shared grid (x-height 0.75, ascender 1.0), x right, y up,
 * per-glyph local coordinates. Stylised approximations, not copied vector art.
 */
export interface NeonGlyph {
  w: number;
  strokes: [number, number][][];
}

export const NEON_GLYPHS: Record<string, NeonGlyph> = {
  s: { w: 0.8, strokes: [[[0.8, 0.75], [0, 0.75], [0, 0.375], [0.8, 0.375], [0.8, 0], [0, 0]]] },
  i: { w: 0.3, strokes: [[[0.15, 0.75], [0.15, 0]], [[0.15, 0.97], [0.15, 0.87]]] },
  n: { w: 0.8, strokes: [[[0, 0], [0, 0.75], [0.8, 0.75], [0.8, 0]]] },
  c: { w: 0.8, strokes: [[[0.8, 0.75], [0, 0.75], [0, 0], [0.8, 0]]] },
  l: { w: 0.3, strokes: [[[0.15, 1.0], [0.15, 0]]] },
  a: { w: 0.8, strokes: [[[0, 0.75], [0.8, 0.75], [0.8, 0], [0, 0], [0, 0.25], [0.8, 0.25]]] },
  r: { w: 0.6, strokes: [[[0, 0], [0, 0.75], [0.6, 0.75], [0.6, 0.5]]] },
};

/** Canvas-space layout of the sign; the 3D tubes mirror it in metres. */
export const NEON_LAYOUT = {
  canvasW: 1024,
  canvasH: 352,
  scale: 100,
  kern: 25,
  left: 40,
  baseline: 188,
  stripeTop: 113,
  stripeBottom: 188,
  stripeX0Frac: 0.73,
  stripeGap: 58,
} as const;

export const STRIPE_COLORS = ['#1f3fff', '#2f7bff', '#3fb6ff', '#7fe3ff'];

const NEON_HALO_COLOR = '#1668ff';

/**
 * Neon halo for the sign tubes: glyph strokes drawn under a wide blur in their
 * tube color with no sharp core pass, so the plane reads as a soft glow hugging
 * the tubes (storefront-neon reference) and can never ghost as letterforms.
 */
export function makeNeonSignHaloTexture(): THREE.CanvasTexture {
  return makeCanvasTexture(NEON_LAYOUT.canvasW, NEON_LAYOUT.canvasH, (ctx) => {
    const haloStroke = (
      points: [number, number][],
      color: string,
      width: number
    ): void => {
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      points.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
      ctx.shadowColor = color;
      ctx.shadowBlur = 46;
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.globalAlpha = 0.5;
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.shadowBlur = 0;
    };

    let penX = 0;
    for (const letter of 'sinclair') {
      const glyph = NEON_GLYPHS[letter];
      for (const stroke of glyph.strokes) {
        haloStroke(
          stroke.map(([ux, uy]) => [
            NEON_LAYOUT.left + penX + ux * NEON_LAYOUT.scale,
            NEON_LAYOUT.baseline - uy * NEON_LAYOUT.scale,
          ]),
          NEON_HALO_COLOR,
          0.3 * NEON_LAYOUT.scale
        );
      }
      penX += glyph.w * NEON_LAYOUT.scale + NEON_LAYOUT.kern;
    }
    const shear = 0.35 * (NEON_LAYOUT.stripeBottom - NEON_LAYOUT.stripeTop);
    STRIPE_COLORS.forEach((color, i) => {
      const x = NEON_LAYOUT.canvasW * NEON_LAYOUT.stripeX0Frac + i * NEON_LAYOUT.stripeGap;
      haloStroke(
        [
          [x, NEON_LAYOUT.stripeBottom],
          [x + shear, NEON_LAYOUT.stripeTop],
        ],
        color,
        0.34 * NEON_LAYOUT.scale
      );
    });
  });
}

/**
 * Wall glow for the neon sign: one big soft elliptical pool of pure gradient —
 * no glyph content at all, so no letterform can survive — fading to zero
 * before the plane edges. Additive-blended dimly by the caller.
 */
export function makeNeonSignWallGlowTexture(
  planeWidth: number,
  planeHeight: number
): THREE.CanvasTexture {
  const canvasW = NEON_LAYOUT.canvasW;
  const canvasH = Math.round((canvasW * planeHeight) / planeWidth);

  return makeCanvasTexture(canvasW, canvasH, (ctx, w, h) => {
    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.scale(1, h / w);
    const pool = ctx.createRadialGradient(0, 0, 0, 0, 0, w * 0.5);
    pool.addColorStop(0, 'rgba(90, 150, 255, 0.5)');
    pool.addColorStop(0.4, 'rgba(90, 150, 255, 0.2)');
    pool.addColorStop(1, 'rgba(90, 150, 255, 0)');
    ctx.fillStyle = pool;
    ctx.fillRect(-w, -w, w * 2, w * 2);
    ctx.restore();
  });
}

/** Soft white steam wisp: radial-gradient puffs drifting up a sine path. */
export function makeSteamTexture(): THREE.CanvasTexture {
  return makeCanvasTexture(64, 128, (ctx, w, h) => {
    const cx = w / 2;
    const steps = 16;
    for (let i = 0; i < steps; i++) {
      const t = i / (steps - 1);
      const y = h - 10 - t * (h - 20);
      const x = cx + Math.sin(t * Math.PI * 2.1) * 8 * t;
      const radius = 6 + t * 13;
      const alpha = 0.5 * (1 - t * 0.8);
      const grad = ctx.createRadialGradient(x, y, 0, x, y, radius);
      grad.addColorStop(0, `rgba(255, 255, 255, ${alpha.toFixed(3)})`);
      grad.addColorStop(0.6, `rgba(255, 255, 255, ${(alpha * 0.45).toFixed(3)})`);
      grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

const MUG_SPRITE_CRAB = [
  '..1.....1..',
  '...1...1...',
  '..1111111..',
  '.11.111.11.',
  '11111111111',
  '1.1111111.1',
  '1.1.....1.1',
  '...11.11...',
];

const MUG_SPRITE_SQUID = [
  '...11...',
  '..1111..',
  '.111111.',
  '11.11.11',
  '11111111',
  '..1..1..',
  '.1.11.1.',
  '1.1..1.1',
];

const MUG_SPRITE_OCTOPUS = [
  '....1111....',
  '.1111111111.',
  '111111111111',
  '111..11..111',
  '111111111111',
  '...11..11...',
  '..11.11.11..',
  '11........11',
];

const MUG_SPRITE_BUNKER = [
  '...111111...',
  '..11111111..',
  '.1111111111.',
  '111111111111',
  '1111....1111',
  '111......111',
];

const MUG_SPRITE_SHIP = [
  '....1....',
  '...111...',
  '..11111..',
  '.1111111.',
  '111111111',
];

/**
 * Arcade print for the black mug: rows of pixel invaders over red bunkers
 * with a small player ship. Centered on the canvas so the wrap seam (u=0/1)
 * stays plain black ceramic; invented artwork, no real trademarks.
 */
export function makeMugPrintTexture(): THREE.CanvasTexture {
  return makeCanvasTexture(512, 224, (ctx, w, h) => {
    ctx.fillStyle = '#0b0b0d';
    ctx.fillRect(0, 0, w, h);

    const drawSprite = (
      sprite: string[],
      color: string,
      cell: number,
      x: number,
      y: number
    ): void => {
      ctx.fillStyle = color;
      for (let ry = 0; ry < sprite.length; ry++) {
        const row = sprite[ry];
        for (let rx = 0; rx < row.length; rx++) {
          if (row[rx] === '1') {
            ctx.fillRect(x + rx * cell, y + ry * cell, cell, cell);
          }
        }
      }
    };

    const drawRow = (
      sprite: string[],
      color: string,
      cell: number,
      count: number,
      gap: number,
      y: number
    ): void => {
      const spriteWidth = sprite[0].length * cell;
      const totalWidth = count * spriteWidth + (count - 1) * gap;
      let x = Math.round((w - totalWidth) / 2);
      for (let i = 0; i < count; i++) {
        drawSprite(sprite, color, cell, x, y);
        x += spriteWidth + gap;
      }
    };

    const cell = 2.5;
    drawRow(MUG_SPRITE_CRAB, '#a4d437', cell, 3, 20, 40);
    drawRow(MUG_SPRITE_SQUID, '#6ec8d8', cell, 4, 16, 74);
    drawRow(MUG_SPRITE_OCTOPUS, '#f06292', cell, 3, 20, 108);
    drawRow(MUG_SPRITE_BUNKER, '#e5342b', cell, 3, 26, 142);
    drawRow(MUG_SPRITE_SHIP, '#6ec8d8', cell, 1, 0, 171);
  });
}