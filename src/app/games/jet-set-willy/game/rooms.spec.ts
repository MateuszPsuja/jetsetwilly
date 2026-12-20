import { buildRoom, type RoomSpec } from './rooms';
import { COLS, COL_15, COL_16, ROWS } from './constants';

const baseSpec: RoomSpec = {
  id: 'test',
  name: 'Test',
  spawn: { col: 4, row: 3 },
};

const row = (room: ReturnType<typeof buildRoom>, r: number): string => room.map[r];

describe('buildRoom', () => {
  it('seals all walls when the room has no exits', () => {
    const room = buildRoom(baseSpec);
    expect(row(room, 0)).toBe('#'.repeat(COLS));
    expect(row(room, ROWS - 1)).toBe('#'.repeat(COLS));
    for (let r = 0; r < ROWS; r++) {
      expect(room.map[r][0]).toBe('#');
      expect(room.map[r][COLS - 1]).toBe('#');
    }
  });

  it('carves doorways only where exits exist', () => {
    const room = buildRoom({
      ...baseSpec,
      exits: { top: 'above', bottom: 'below', left: 'west', right: 'east' },
    });
    // Top/bottom exits open exactly the two doorway columns.
    expect(row(room, 0)[COL_15]).toBe('.');
    expect(row(room, 0)[COL_16]).toBe('.');
    expect(row(room, 0)[COL_15 - 1]).toBe('#');
    expect(row(room, ROWS - 1)[COL_15]).toBe('.');
    expect(row(room, ROWS - 1)[COL_16]).toBe('.');
    // Side exits open rows 10-12 of the respective wall column.
    for (const r of [10, 11, 12]) {
      expect(room.map[r][0]).toBe('.');
      expect(room.map[r][COLS - 1]).toBe('.');
    }
    expect(room.map[9][0]).toBe('#');
    expect(room.map[13][0]).toBe('#');
  });

  it('carves pits into the bottom wall', () => {
    const room = buildRoom({ ...baseSpec, pits: [[4, 6]] });
    const bottom = row(room, ROWS - 1);
    expect(bottom[4]).toBe('.');
    expect(bottom[5]).toBe('.');
    expect(bottom[6]).toBe('.');
    expect(bottom[3]).toBe('#');
    expect(bottom[7]).toBe('#');
  });

  it('stamps stairs in the requested direction', () => {
    const right = buildRoom({ ...baseSpec, stairs: [{ col: 10, row: 20, dir: 'right', steps: 3 }] });
    expect(right.map[20][10]).toBe('S');
    expect(right.map[19][11]).toBe('S');
    expect(right.map[18][12]).toBe('S');

    const left = buildRoom({ ...baseSpec, stairs: [{ col: 10, row: 20, dir: 'left', steps: 3 }] });
    expect(left.map[20][10]).toBe('S');
    expect(left.map[19][9]).toBe('S');
    expect(left.map[18][8]).toBe('S');
  });

  it('stamps solid props as floor but never in protected cells', () => {
    const room = buildRoom({
      ...baseSpec,
      props: [
        { col: 12, row: 18, sprite: 'prop-bed', solid: true, len: 3 },
        // Overlaps the spawn drop zone (col 4, rows 2-5): must not stamp.
        { col: 4, row: 3, sprite: 'prop-table', solid: true, len: 2 },
      ],
    });
    expect(room.map[18][12]).toBe('=');
    expect(room.map[18][13]).toBe('=');
    expect(room.map[18][14]).toBe('=');
    expect(room.map[3][4]).toBe('.');
    expect(room.map[3][5]).toBe('.');
  });

  it('derives bounce pads from bounce props with a 2-tile default length', () => {
    const room = buildRoom({
      ...baseSpec,
      props: [
        { col: 10, row: 22, sprite: 'prop-rug', bounce: true },
        { col: 14, row: 22, sprite: 'prop-rug', bounce: true, len: 4 },
        { col: 20, row: 22, sprite: 'prop-crate' },
        { col: 24, row: 22, sprite: 'prop-table', solid: true, len: 2 },
      ],
    });
    expect(room.bouncePads).toEqual([
      { col: 10, row: 22, len: 2 },
      { col: 14, row: 22, len: 4 },
    ]);
  });

  it('applies rope, guardian and theme defaults', () => {
    const room = buildRoom({
      ...baseSpec,
      ropes: [{ col: 15, row: 2, length: 150 }],
      guardians: [{ col: 8, row: 22, type: 'patrol-h' }],
    });
    expect(room.ropes[0]).toEqual({
      col: 15,
      row: 2,
      length: 150,
      maxLength: 156,
      initialAngle: 0,
    });
    expect(room.guardians[0].range).toEqual([8, 8]);
    expect(room.theme.wallStyle).toBe('tile-brick-orange');
    expect(room.theme.paper).toBe(0);
  });

  it('merges room themes over the defaults', () => {
    const room = buildRoom({
      ...baseSpec,
      theme: { paper: 9, wallStyle: 'tile-wood', ambience: 'ice' },
    });
    expect(room.theme.paper).toBe(9);
    expect(room.theme.wallStyle).toBe('tile-wood');
    expect(room.theme.ambience).toBe('ice');
    expect(room.theme.floorStyle).toBe('band-floor-14'); // default kept
  });
});
