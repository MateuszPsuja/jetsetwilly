import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createCanvas } from '@napi-rs/canvas';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const texturesPath = resolve(root, 'src/app/games/jet-set-willy/game/textures.ts');
const constantsPath = resolve(root, 'src/app/games/jet-set-willy/game/constants.ts');

const ICO_SIZES = [16, 32, 48, 64];
const TOUCH_ICON_SIZE = 180;
const BACKGROUND = '#00ffff';

function readSource(path) {
  return readFileSync(path, 'utf8');
}

function parseSprite(textures) {
  const block = textures.match(/const\s+PLAYER_0\s*=\s*\[([\s\S]*?)\]/);
  if (!block) {
    throw new Error('Could not find `const PLAYER_0 = [...]` in textures.ts');
  }
  const rows = [...block[1].matchAll(/'([^']*)'/g)].map((m) => m[1]);
  if (rows.length === 0) {
    throw new Error('PLAYER_0 block in textures.ts contains no quoted row strings');
  }
  const width = Math.max(...rows.map((r) => r.length));
  if (!rows.every((r) => r.length === width)) {
    throw new Error(`PLAYER_0 rows are not all the same width: ${rows.map((r) => r.length)}`);
  }
  return rows;
}

function parsePalette(constants) {
  const block = constants.match(/export\s+const\s+PALETTE\s*=\s*\[([\s\S]*?)\]/);
  if (!block) {
    throw new Error('Could not find `export const PALETTE = [...]` in constants.ts');
  }
  const colors = [...block[1].matchAll(/'(#[0-9a-f]{6})'/g)].map((m) => m[1]);
  if (colors.length === 0) {
    throw new Error('PALETTE array in constants.ts contains no hex color strings');
  }
  return colors;
}

function parsePixelPalette(textures, palette, letters) {
  const block = textures.match(/const\s+PIXEL_PALETTE[^=]*=\s*\{([\s\S]*?)\}/);
  if (!block) {
    throw new Error('Could not find `const PIXEL_PALETTE = {...}` in textures.ts');
  }
  const body = block[1];
  const resolved = {};
  for (const letter of letters) {
    const entry = body.match(
      new RegExp(`(?:^|[,\\s{])${letter}\\s*:\\s*(?:'(#[0-9a-fA-F]{6})'|PALETTE\\[(\\d+)\\])`),
    );
    if (!entry) {
      throw new Error(`PIXEL_PALETTE has no entry for sprite letter '${letter}'`);
    }
    if (entry[1]) {
      resolved[letter] = entry[1];
    } else {
      const index = Number(entry[2]);
      if (!palette[index]) {
        throw new Error(
          `PIXEL_PALETTE letter '${letter}' references out-of-range PALETTE[${index}]`,
        );
      }
      resolved[letter] = palette[index];
    }
  }
  return resolved;
}

function collectLetters(rows) {
  const letters = new Set();
  for (const row of rows) {
    for (const ch of row) {
      if (ch !== '.') {
        letters.add(ch);
      }
    }
  }
  return [...letters];
}

function renderSprite(rows, colors, size) {
  const height = rows.length;
  const width = Math.max(...rows.map((r) => r.length));
  const scale = Math.max(1, Math.floor((size * 0.9) / height));
  const offsetX = Math.floor((size - width * scale) / 2);
  const offsetY = Math.floor((size - height * scale) / 2);

  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = BACKGROUND;
  ctx.fillRect(0, 0, size, size);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const letter = rows[y][x];
      if (letter === '.') {
        continue;
      }
      ctx.fillStyle = colors[letter];
      ctx.fillRect(offsetX + x * scale, offsetY + y * scale, scale, scale);
    }
  }
  return canvas.toBuffer('image/png');
}

function buildIco(pngEntries) {
  const count = pngEntries.length;
  const headerSize = 6 + count * 16;
  const header = Buffer.alloc(headerSize);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(count, 4);

  let offset = headerSize;
  pngEntries.forEach((entry, i) => {
    const base = 6 + i * 16;
    header.writeUInt8(entry.size % 256, base);
    header.writeUInt8(entry.size % 256, base + 1);
    header.writeUInt8(0, base + 2);
    header.writeUInt8(0, base + 3);
    header.writeUInt16LE(1, base + 4);
    header.writeUInt16LE(32, base + 6);
    header.writeUInt32LE(entry.png.length, base + 8);
    header.writeUInt32LE(offset, base + 12);
    offset += entry.png.length;
  });

  return Buffer.concat([header, ...pngEntries.map((e) => e.png)]);
}

function main() {
  const textures = readSource(texturesPath);
  const constants = readSource(constantsPath);

  const rows = parseSprite(textures);
  const palette = parsePalette(constants);
  const letters = collectLetters(rows);
  const colors = parsePixelPalette(textures, palette, letters);

  const outputs = new Map();
  for (const size of ICO_SIZES) {
    outputs.set(size, renderSprite(rows, colors, size));
  }
  const touchIcon = renderSprite(rows, colors, TOUCH_ICON_SIZE);

  const icoPath = resolve(root, 'public/favicon.ico');
  const touchPath = resolve(root, 'public/apple-touch-icon.png');

  const ico = buildIco(ICO_SIZES.map((size) => ({ size, png: outputs.get(size) })));
  writeFileSync(icoPath, ico);
  writeFileSync(touchPath, touchIcon);

  console.log(`wrote ${icoPath} (${ico.length} bytes, sizes: ${ICO_SIZES.join(', ')})`);
  console.log(
    `wrote ${touchPath} (${touchIcon.length} bytes, size: ${TOUCH_ICON_SIZE}x${TOUCH_ICON_SIZE})`,
  );
}

main();
