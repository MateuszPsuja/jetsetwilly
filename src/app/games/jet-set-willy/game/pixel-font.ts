import type { GameObjects, Scene, Textures } from 'phaser';

const GLYPH_ORDER = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 :+.-';
const GLYPH_COLS = 8;
const GLYPH_CELL = 8;
export const GLYPH_ATLAS_KEY = 'pixel-font-atlas';

const GLYPHS: Record<string, string[]> = {
  A: ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  B: ['####.', '#...#', '#...#', '####.', '#...#', '#...#', '####.'],
  C: ['.####', '#....', '#....', '#....', '#....', '#....', '.####'],
  D: ['####.', '#...#', '#...#', '#...#', '#...#', '#...#', '####.'],
  E: ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
  F: ['#####', '#....', '#....', '####.', '#....', '#....', '#....'],
  G: ['.####', '#....', '#....', '#.###', '#...#', '#...#', '.###.'],
  H: ['#...#', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  I: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '#####'],
  J: ['..###', '...#.', '...#.', '...#.', '...#.', '#..#.', '.##..'],
  K: ['#...#', '#..#.', '#.#..', '##...', '#.#..', '#..#.', '#...#'],
  L: ['#....', '#....', '#....', '#....', '#....', '#....', '#####'],
  M: ['#...#', '##.##', '#.#.#', '#.#.#', '#...#', '#...#', '#...#'],
  N: ['#...#', '##..#', '#.#.#', '#..##', '#...#', '#...#', '#...#'],
  O: ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  P: ['####.', '#...#', '#...#', '####.', '#....', '#....', '#....'],
  Q: ['.###.', '#...#', '#...#', '#...#', '#.#.#', '#..#.', '.##.#'],
  R: ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
  S: ['.####', '#....', '#....', '.###.', '....#', '....#', '####.'],
  T: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'],
  U: ['#...#', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  V: ['#...#', '#...#', '#...#', '#...#', '#...#', '.###.', '..#..'],
  W: ['#...#', '#...#', '#...#', '#.#.#', '#.#.#', '##.##', '#...#'],
  X: ['#...#', '#...#', '.###.', '..#..', '.###.', '#...#', '#...#'],
  Y: ['#...#', '#...#', '.###.', '..#..', '..#..', '..#..', '..#..'],
  Z: ['#####', '....#', '...#.', '..#..', '.#...', '#....', '#####'],
  '0': ['.###.', '#...#', '#..##', '#.#.#', '##..#', '#...#', '.###.'],
  '1': ['..#..', '.##..', '..#..', '..#..', '..#..', '..#..', '#####'],
  '2': ['.###.', '#...#', '....#', '...#.', '..#..', '.#...', '#####'],
  '3': ['####.', '....#', '....#', '.###.', '....#', '....#', '####.'],
  '4': ['...#.', '..##.', '.#.#.', '#..#.', '#####', '...#.', '...#.'],
  '5': ['#####', '#....', '#....', '####.', '....#', '#...#', '.###.'],
  '6': ['.###.', '#....', '#....', '####.', '#...#', '#...#', '.###.'],
  '7': ['#####', '....#', '...#.', '..#..', '..#..', '..#..', '..#..'],
  '8': ['.###.', '#...#', '#...#', '.###.', '#...#', '#...#', '.###.'],
  '9': ['.###.', '#...#', '#...#', '.####', '....#', '....#', '.###.'],
  ' ': ['.....', '.....', '.....', '.....', '.....', '.....', '.....'],
  ':': ['.....', '..#..', '..#..', '.....', '..#..', '..#..', '.....'],
  '+': ['.....', '..#..', '..#..', '#####', '..#..', '..#..', '.....'],
  '.': ['.....', '.....', '.....', '.....', '.....', '.##..', '.##..'],
  '-': ['.....', '.....', '.....', '#####', '.....', '.....', '.....'],
};

let whiteAtlas: HTMLCanvasElement | null = null;
const tintedAtlases = new Map<string, HTMLCanvasElement>();

function buildWhiteAtlas(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = GLYPH_COLS * GLYPH_CELL;
  canvas.height = Math.ceil(GLYPH_ORDER.length / GLYPH_COLS) * GLYPH_CELL;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D context unavailable');
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < GLYPH_ORDER.length; i++) {
    const rows = GLYPHS[GLYPH_ORDER[i]];
    const ox = (i % GLYPH_COLS) * GLYPH_CELL;
    const oy = Math.floor(i / GLYPH_COLS) * GLYPH_CELL;
    rows.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        if (row[x] === '#') ctx.fillRect(ox + x, oy + y, 1, 1);
      }
    });
  }
  return canvas;
}

export function ensureGlyphAtlas(scene: Scene): void {
  if (!whiteAtlas) whiteAtlas = buildWhiteAtlas();
  if (!scene.textures.exists(GLYPH_ATLAS_KEY)) {
    scene.textures.addCanvas(GLYPH_ATLAS_KEY, whiteAtlas);
  }
}

function tintedAtlas(color: string): HTMLCanvasElement {
  let atlas = tintedAtlases.get(color);
  if (!atlas) {
    if (!whiteAtlas) whiteAtlas = buildWhiteAtlas();
    atlas = document.createElement('canvas');
    atlas.width = whiteAtlas.width;
    atlas.height = whiteAtlas.height;
    const ctx = atlas.getContext('2d');
    if (!ctx) throw new Error('2D context unavailable');
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(whiteAtlas, 0, 0);
    ctx.globalCompositeOperation = 'source-in';
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, atlas.width, atlas.height);
    tintedAtlases.set(color, atlas);
  }
  return atlas;
}

export type PixelTextAlign = 'left' | 'center' | 'right';

export interface PixelTextOptions {
  x: number;
  y: number;
  chars: number;
  scale?: number;
  align?: PixelTextAlign;
  depth?: number;
  color?: string;
  shadow?: { color: string; dx: number; dy: number };
}

export class PixelText {
  readonly image: GameObjects.Image;
  private readonly texture: Textures.CanvasTexture;
  private readonly scale: number;
  private readonly align: PixelTextAlign;
  private readonly color: string;
  private readonly shadow: { color: string; dx: number; dy: number } | null;
  private readonly canvasW: number;
  private readonly canvasH: number;
  private current = '';
  private static nextKey = 0;

  constructor(scene: Scene, options: PixelTextOptions) {
    ensureGlyphAtlas(scene);
    this.scale = options.scale ?? 1;
    this.align = options.align ?? 'left';
    this.color = options.color ?? '#ffffff';
    this.shadow = options.shadow ?? null;
    this.canvasW = Math.max(1, options.chars) * GLYPH_CELL * this.scale;
    this.canvasH = GLYPH_CELL * this.scale;
    const key = `pixel-text-${PixelText.nextKey++}`;
    const texture = scene.textures.createCanvas(key, this.canvasW, this.canvasH);
    if (!texture) throw new Error(`Failed to create pixel-text texture ${key}`);
    this.texture = texture;
    this.image = scene.add.image(options.x, options.y, key);
    this.image.setOrigin(0, 0);
    if (options.depth !== undefined) this.image.setDepth(options.depth);
  }

  get text(): string {
    return this.current;
  }

  setText(text: string): void {
    if (text === this.current) return;
    this.current = text;
    const ctx = this.texture.context;
    ctx.clearRect(0, 0, this.canvasW, this.canvasH);
    const upper = text.toUpperCase();
    const width = upper.length * GLYPH_CELL * this.scale;
    let ox = 0;
    if (this.align === 'center') ox = Math.floor((this.canvasW - width) / 2);
    else if (this.align === 'right') ox = this.canvasW - width;
    if (this.shadow) this.blit(ctx, upper, ox + this.shadow.dx, this.shadow.dy, this.shadow.color);
    this.blit(ctx, upper, ox, 0, this.color);
    this.texture.refresh();
  }

  private blit(
    ctx: CanvasRenderingContext2D,
    text: string,
    ox: number,
    oy: number,
    color: string
  ): void {
    const atlas = tintedAtlas(color);
    const cell = GLYPH_CELL * this.scale;
    for (let i = 0; i < text.length; i++) {
      const index = GLYPH_ORDER.indexOf(text[i]);
      if (index < 0) continue;
      const sx = (index % GLYPH_COLS) * GLYPH_CELL;
      const sy = Math.floor(index / GLYPH_COLS) * GLYPH_CELL;
      ctx.drawImage(atlas, sx, sy, GLYPH_CELL, GLYPH_CELL, ox + i * cell, oy, cell, cell);
    }
  }

  destroy(): void {
    this.image.destroy();
    this.texture.destroy();
  }
}