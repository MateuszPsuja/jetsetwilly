import * as THREE from 'three';

/** Deterministic pseudo-random generator so textures look the same every load. */
function makeRandom(seed: number): () => number {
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

/** Warm oak floor with plank seams. */
export function makeFloorTexture(): THREE.CanvasTexture {
  const texture = makeCanvasTexture(512, 512, (ctx, w, h) => {
    drawWoodGrain(ctx, w, h, '#8a5a33', '#4c2f18', '#a9744a', 1337, 6);
    // Vertical butt joints, offset per row.
    const rand = makeRandom(99);
    const rowH = h / 6;
    ctx.fillStyle = '#3d2412';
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
    drawWoodGrain(ctx, w, h, '#6e4526', '#3a2210', '#8f5f3a', 4242, 1);
  });
}

/** Muted 1980s wallpaper: warm cream with a faint vertical stripe. */
export function makeWallTexture(): THREE.CanvasTexture {
  const texture = makeCanvasTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#c9bda2';
    ctx.fillRect(0, 0, w, h);
    const rand = makeRandom(77);
    ctx.globalAlpha = 0.05;
    for (let x = 0; x < w; x += 16) {
      ctx.fillStyle = rand() > 0.5 ? '#b3a688' : '#d6cbb2';
      ctx.fillRect(x, 0, 8, h);
    }
    ctx.globalAlpha = 0.04;
    for (let i = 0; i < 900; i++) {
      ctx.fillStyle = rand() > 0.5 ? '#000000' : '#ffffff';
      ctx.fillRect(rand() * w, rand() * h, 1, 1);
    }
    ctx.globalAlpha = 1;
  });
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

/** Retro geometric rug: concentric bands in muted 80s tones. */
export function makeRugTexture(): THREE.CanvasTexture {
  return makeCanvasTexture(512, 512, (ctx, w, h) => {
    const bands = ['#7c3b2a', '#c98d4b', '#e3d9c2', '#5d6e5a', '#a4552f', '#e3d9c2', '#7c3b2a'];
    ctx.fillStyle = bands[0];
    ctx.fillRect(0, 0, w, h);
    const cx = w / 2;
    const cy = h / 2;
    for (let i = bands.length - 1; i >= 0; i--) {
      const radius = (w / 2) * ((i + 1) / bands.length) * 0.98;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fillStyle = bands[i];
      ctx.fill();
    }
    // Weave noise.
    const rand = makeRandom(555);
    ctx.globalAlpha = 0.06;
    for (let i = 0; i < 2600; i++) {
      ctx.fillStyle = rand() > 0.5 ? '#000000' : '#ffffff';
      ctx.fillRect(rand() * w, rand() * h, 2, 1);
    }
    ctx.globalAlpha = 1;
  });
}

/** Dusk sky seen through the window: warm horizon fading into blue. */
export function makeSkyTexture(): THREE.CanvasTexture {
  return makeCanvasTexture(256, 256, (ctx, w, h) => {
    const gradient = ctx.createLinearGradient(0, 0, 0, h);
    gradient.addColorStop(0, '#2c4a7c');
    gradient.addColorStop(0.45, '#7d6a8a');
    gradient.addColorStop(0.72, '#e8a05c');
    gradient.addColorStop(1, '#f6c87a');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, w, h);
    // Sun glow low on the horizon.
    const glow = ctx.createRadialGradient(w * 0.62, h * 0.78, 4, w * 0.62, h * 0.78, 70);
    glow.addColorStop(0, 'rgba(255, 240, 200, 0.95)');
    glow.addColorStop(1, 'rgba(255, 240, 200, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);
    // Distant rooftops silhouette.
    ctx.fillStyle = '#241c2e';
    const rand = makeRandom(31);
    let x = 0;
    while (x < w) {
      const bw = 14 + rand() * 26;
      const bh = 12 + rand() * 30;
      ctx.fillRect(x, h - bh, bw, bh);
      x += bw + 2 + rand() * 6;
    }
  });
}

/** Wall poster: a retro "Jet Set Willy" gig-poster style print. */
export function makePosterTexture(): THREE.CanvasTexture {
  return makeCanvasTexture(384, 512, (ctx, w, h) => {
    ctx.fillStyle = '#141824';
    ctx.fillRect(0, 0, w, h);
    // Frame border.
    ctx.strokeStyle = '#e8e2d0';
    ctx.lineWidth = 10;
    ctx.strokeRect(10, 10, w - 20, h - 20);
    ctx.strokeStyle = '#b80000';
    ctx.lineWidth = 3;
    ctx.strokeRect(22, 22, w - 44, h - 44);

    // Rainbow stripes (Sinclair-style: red, yellow, green, cyan).
    const stripes = ['#e03010', '#f2c200', '#20a830', '#20c8d8'];
    ctx.save();
    ctx.translate(w / 2, 118);
    ctx.rotate((-24 * Math.PI) / 180);
    stripes.forEach((color, i) => {
      ctx.fillStyle = color;
      ctx.fillRect(-92, -34 + i * 17, 184, 13);
    });
    ctx.restore();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#f2c200';
    ctx.font = 'bold 44px monospace';
    ctx.fillText('JET SET', w / 2, 218);
    ctx.fillStyle = '#e8e2d0';
    ctx.fillText('WILLY', w / 2, 264);

    // Pixel-art Willy: white shirt, dark trousers, moustache.
    const px = 8;
    const ox = w / 2 - 5 * px;
    const oy = 300;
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

    ctx.fillStyle = '#9aa4b8';
    ctx.font = '16px monospace';
    ctx.fillText('THE MANSION AWAITS', w / 2, 442);
    ctx.fillStyle = '#5d6880';
    ctx.font = '13px monospace';
    ctx.fillText('· 1984 ·', w / 2, 466);
  });
}

/** Cassette tape label: dark shell with a printed label and reel windows. */
export function makeCassetteTexture(): THREE.CanvasTexture {
  return makeCanvasTexture(256, 176, (ctx, w, h) => {
    ctx.fillStyle = '#26262a';
    ctx.fillRect(0, 0, w, h);
    // Label.
    ctx.fillStyle = '#d8cfb8';
    ctx.fillRect(18, 14, w - 36, h - 62);
    ctx.fillStyle = '#b80000';
    ctx.fillRect(18, 14, w - 36, 16);
    ctx.fillStyle = '#1a1a1a';
    ctx.font = 'bold 15px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('MIXTAPE', w / 2, 27);
    ctx.font = '13px monospace';
    ctx.fillStyle = '#3a3a3a';
    ctx.fillText('SIDE A', w / 2, 52);
    ctx.strokeStyle = '#8a8272';
    ctx.lineWidth = 2;
    ctx.strokeRect(48, 62, w - 96, 26);
    // Reel windows.
    ctx.fillStyle = '#141416';
    ctx.beginPath();
    ctx.arc(w / 2 - 34, 75, 11, 0, Math.PI * 2);
    ctx.arc(w / 2 + 34, 75, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#6e6455';
    ctx.beginPath();
    ctx.arc(w / 2 - 34, 75, 4, 0, Math.PI * 2);
    ctx.arc(w / 2 + 34, 75, 4, 0, Math.PI * 2);
    ctx.fill();
    // Screw holes.
    ctx.fillStyle = '#0e0e10';
    [
      [10, 10],
      [w - 10, 10],
      [10, h - 10],
      [w - 10, h - 10],
    ].forEach(([x, y]) => {
      ctx.beginPath();
      ctx.arc(x, y, 4, 0, Math.PI * 2);
      ctx.fill();
    });
  });
}