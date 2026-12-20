import { ROOM_MAP, ROOM_SPECS } from './rooms';
import type { ExitDirection, RoomDef } from './rooms';
import { COLS, HEIGHT, PLAYER_H, PLAYER_W, ROWS, TILE, WIDTH } from './constants';

const SOLID = new Set(['#', '=', 'S']);

const isSolid = (room: RoomDef, col: number, row: number): boolean =>
  col >= 0 && col < COLS && row >= 0 && row < ROWS && SOLID.has(room.map[row][col]);

/**
 * T1 — stair/platform headroom.
 *
 * The player is PLAYER_H (11 px) tall, so standing on the top surface of a
 * solid cell (c,r) occupies rows r-1 and r-2. Any solid cell with an empty
 * cell directly above must therefore have two empty cells above it, or the
 * surface is crushed and unusable (the BUG 2 class: a staircase top step
 * stamped two rows under a row-18 platform).
 *
 * Exception: a step ('S') two rows above an empty cell is the open underside
 * of a diagonal staircase — the gap below the steps is intentional space, not
 * a crushed standing surface.
 */
describe('room layout guardrails', () => {
  it('T1: every standable solid cell has 11 px of headroom', () => {
    for (const spec of ROOM_SPECS) {
      const room = ROOM_MAP[spec.id];
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          if (!SOLID.has(room.map[r][c])) continue;
          const above1 = r - 1 >= 0 ? room.map[r - 1][c] : '.';
          if (SOLID.has(above1)) continue; // buried cell, no standing surface
          const above2 = r - 2 >= 0 ? room.map[r - 2][c] : '.';
          if (SOLID.has(above2) && above2 !== 'S') {
            expect.fail(
              `${spec.id}: solid cell (${c},${r}) '${room.map[r][c]}' has only ` +
                `'${above1}' headroom; '${above2}' at (${c},${r - 2}) crushes it`
            );
          }
        }
      }
    }
  });

  /**
   * T2 — entry spawns are safe.
   *
   * Replicates GameScene.spawnPlayer for every entry direction a room can
   * actually receive (derived from the exits of all other rooms) and asserts
   * the spawn rect overlaps no hazard hitbox, no guardian patrol band, and no
   * solid tile. This is the BUG 1 / BUG 3 class: a room whose entry drop
   * column lands on spikes or a guardian patrol kills Willy on the first
   * frame, and respawn() reloads the same room so all lives burn to GAME OVER.
   */
  interface Rect {
    x: number;
    y: number;
    w: number;
    h: number;
  }

  const overlaps = (a: Rect, b: Rect): boolean =>
    a.x + a.w > b.x && a.x < b.x + b.w && a.y + a.h > b.y && a.y < b.y + b.h;

  const spawnRect = (room: RoomDef, dir: ExitDirection | null): Rect => {
    if (dir === 'top') return { x: 12 * TILE + 4 - PLAYER_W / 2, y: 10, w: PLAYER_W, h: PLAYER_H };
    if (dir === 'bottom')
      return { x: 12 * TILE + 4 - PLAYER_W / 2, y: HEIGHT - 8 - PLAYER_H, w: PLAYER_W, h: PLAYER_H };
    if (dir === 'left') return { x: 10, y: 11 * TILE - PLAYER_H / 2, w: PLAYER_W, h: PLAYER_H };
    if (dir === 'right')
      return { x: WIDTH - 10 - PLAYER_W, y: 11 * TILE - PLAYER_H / 2, w: PLAYER_W, h: PLAYER_H };
    return { x: room.spawn.col * TILE, y: room.spawn.row * TILE, w: PLAYER_W, h: PLAYER_H };
  };

  const hazardRect = (h: { col: number; row: number; type: 'spikes' | 'candle' }): Rect => ({
    x: h.col * TILE + (h.type === 'candle' ? 1 : 0),
    y: h.row * TILE + (h.type === 'spikes' ? 2 : 0),
    w: h.type === 'spikes' ? 8 : 6,
    h: h.type === 'spikes' ? 6 : 8,
  });

  /** Guardian hitbox (6x9) swept across its whole patrol band. */
  const guardianBands = (g: RoomDef['guardians'][number]): Rect[] => {
    if (g.type === 'patrol-h') {
      const minX = g.range[0] * TILE + 1;
      const maxX = (g.range[1] + 1) * TILE - 7;
      const y = g.row * TILE - 1;
      return [{ x: minX, y, w: maxX - minX + 6, h: 9 }];
    }
    if (g.type === 'patrol-v') {
      const minY = g.range[0] * TILE;
      const maxY = (g.range[1] + 1) * TILE - 9;
      const x = g.col * TILE + 1;
      return [{ x, y: minY, w: 6, h: maxY - minY + 9 }];
    }
    // bounce: vertical bounce confined to the floor band under its column.
    const floorY = 23 * TILE - 9;
    return [{ x: g.col * TILE + 1, y: floorY, w: 6, h: 9 }];
  };

  /**
   * Entry directions a room can receive: for every other room whose exit
   * points at it, the player arrives through the OPPOSITE side (exiting a
   * room's top lands in the target with entry 'bottom', etc. — see
   * GameScene.updateTransitions).
   */
  const OPPOSITE: Record<ExitDirection, ExitDirection> = {
    top: 'bottom',
    bottom: 'top',
    left: 'right',
    right: 'left',
  };

  const entryDirectionsFor = (roomId: string): ExitDirection[] => {
    const dirs = new Set<ExitDirection>();
    for (const spec of ROOM_SPECS) {
      for (const [dir, target] of Object.entries(spec.exits ?? {})) {
        if (target === roomId) dirs.add(OPPOSITE[dir as ExitDirection]);
      }
    }
    return [...dirs];
  };

  it('T2: every reachable entry spawn is clear of hazards, guardians and solids', () => {
    for (const spec of ROOM_SPECS) {
      const room = ROOM_MAP[spec.id];
      const directions: (ExitDirection | null)[] = [null, ...entryDirectionsFor(spec.id)];
      for (const dir of directions) {
        const rect = spawnRect(room, dir);
        const label = `${spec.id} entry '${dir ?? 'spawn'}'`;

        for (const h of room.hazards) {
          expect(overlaps(rect, hazardRect(h)), `${label} overlaps ${h.type} at (${h.col},${h.row})`).toBe(
            false
          );
        }
        for (const g of room.guardians) {
          for (const band of guardianBands(g)) {
            expect(overlaps(rect, band), `${label} overlaps ${g.type} guardian at (${g.col},${g.row})`).toBe(
              false
            );
          }
        }
        const minCol = Math.floor(rect.x / TILE);
        const maxCol = Math.floor((rect.x + rect.w - 0.001) / TILE);
        const minRow = Math.floor(rect.y / TILE);
        const maxRow = Math.floor((rect.y + rect.h - 0.001) / TILE);
        for (let r = minRow; r <= maxRow; r++) {
          for (let c = minCol; c <= maxCol; c++) {
            expect(isSolid(room, c, r), `${label} spawns inside solid tile (${c},${r})`).toBe(false);
          }
        }
      }
    }
  });

  /**
   * T3 — bounce pads sit on open floor.
   *
   * A trampoline pad is only fun if the player can actually reach it and be
   * launched: every footprint cell must be open air '.' (no stairs 'S',
   * platform '=' or stamped furniture), the band above it must be clear so
   * the launch is not capped by a ceiling, and no hazard may sit on the pad.
   */
  it('T3: every bounce pad footprint is open floor, clear of hazards and ceilings', () => {
    for (const spec of ROOM_SPECS) {
      const room = ROOM_MAP[spec.id];
      for (const pad of room.bouncePads) {
        for (let i = 0; i < pad.len; i++) {
          const c = pad.col + i;
          const label = `${spec.id}: pad cell (${c},${pad.row})`;
          expect(room.map[pad.row][c], `${label} is not open floor`).toBe('.');
          for (const h of room.hazards) {
            expect(h.col === c && h.row === pad.row, `${label} overlaps a ${h.type} hazard`).toBe(
              false
            );
          }
          // Launch headroom: the two rows above the pad must be open air.
          for (const r of [pad.row - 1, pad.row - 2]) {
            expect(
              r >= 0 && room.map[r][c] === '.',
              `${label} has a ceiling at (${c},${r})`
            ).toBe(true);
          }
        }
      }
    }
  });

  /**
   * T4 — beach pits are standable water, not death holes.
   *
   * The beach carves pits into the bottom wall; an unguarded pit lets the
   * player fall out of the room and burn a life. Every pit span must be
   * filled with solid water props so the surface sits flush with the floor
   * (row 23 top) and walking or falling in is safe.
   */
  it('T4: every beach pit is filled with a solid water surface', () => {
    const spec = ROOM_SPECS.find(s => s.id === 'the-beach');
    const room = ROOM_MAP['the-beach'];
    expect(spec).toBeDefined();
    for (const [c0, c1] of spec!.pits ?? []) {
      for (let c = c0; c <= c1; c++) {
        expect(
          room.map[ROWS - 1][c],
          `the-beach: pit cell (${c},${ROWS - 1}) is not a solid water surface`
        ).toBe('=');
      }
    }
  });
});