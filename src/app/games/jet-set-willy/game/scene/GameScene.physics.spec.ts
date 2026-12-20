import { vi } from 'vitest';
import Phaser from 'phaser';

import { GameScene, type GameEvents } from './GameScene';
import { JetSoundService } from '../sound.service';
import { TILE, JUMP_VELOCITY, TRAMPOLINE_BOUNCE, COYOTE_TIME, JUMP_BUFFER_TIME } from '../constants';

const soundStub = {
  jump: vi.fn(),
  land: vi.fn(),
  bounce: vi.fn(),
  grab: vi.fn(),
  release: vi.fn(),
  pickup: vi.fn(),
  win: vi.fn(),
  gameOver: vi.fn(),
  fall: vi.fn(),
  death: vi.fn(),
  roomTransition: vi.fn(),
  unlock: vi.fn(),
  startMusic: vi.fn(),
  stopMusic: vi.fn(),
  pauseMusic: vi.fn(),
  resumeMusic: vi.fn(),
} as unknown as JetSoundService;

interface PlayerInternals {
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  grounded: boolean;
  grabbed: unknown;
  grabDistance: number;
}

interface RopeInternals {
  anchorY: number;
  length: number;
}

interface SceneInternals {
  player: PlayerInternals;
  ropes: RopeInternals[];
  status: string;
  lives: number;
  endTexts: unknown[];
  kill(reason: 'hazard' | 'guardian' | 'fall'): void;
  restart(): void;
  coyote: number;
  jumpBuffer: number;
  ropeCooldown: number;
  updateMovement(dt: number): void;
  updateGrab(dt: number, pressedLeft: boolean, pressedRight: boolean): void;
  tryGrab(): void;
  moveX(p: PlayerInternals, dx: number): void;
  moveY(p: PlayerInternals, dy: number): void;
  collidesAt(x: number, y: number): boolean;
}

const internals = (scene: GameScene): SceneInternals =>
  scene as unknown as SceneInternals;

describe('GameScene physics', () => {
  let game: Phaser.Game;
  let scene: GameScene;
  let parent: HTMLDivElement;

  beforeEach(async () => {
    vi.clearAllMocks();
    const events: GameEvents = {
      onLivesChanged: vi.fn(),
      onGlassesChanged: vi.fn(),
      onStatusChanged: vi.fn(),
      onRoomChanged: vi.fn(),
    };
    scene = new GameScene(soundStub, events);
    parent = document.createElement('div');
    document.body.appendChild(parent);
    game = new Phaser.Game({
      type: Phaser.CANVAS,
      width: 256,
      height: 192,
      parent,
      scene: [scene],
      pixelArt: true,
      backgroundColor: '#000000',
    });
    await scene.whenReady();
    scene.startGame();
  });

  afterEach(() => {
    game.destroy(true);
    parent.remove();
  });

  it('treats wall/floor/step tiles as solid and open air as free', () => {
    const s = internals(scene);
    // Bathroom floor (row 23) is solid; open air above the tub is not.
    expect(s.collidesAt(20 * TILE + 1, 23 * TILE + 1)).toBe(true);
    expect(s.collidesAt(12 * TILE, 12 * TILE)).toBe(false);
  });

  it('stops horizontal movement at a wall', () => {
    const s = internals(scene);
    const p = s.player;
    // Bathroom's left wall is col 0 (no left exit). A small step into it is
    // reverted; note that walking fully off-map is intentionally left to
    // updateTransitions (exit or fall), not to wall collision.
    p.x = 10;
    p.y = 100;
    s.moveX(p, -4);
    expect(p.x).toBe(10);
  });

  it('steps up a single-tile ledge instead of blocking', () => {
    const s = internals(scene);
    const p = s.player;
    // Bathroom stairs: 'S' at (24,22); floor row 23. Stand beside the step.
    p.x = 180;
    p.y = 23 * TILE - p.h;
    p.grounded = true;
    s.moveX(p, 12);
    expect(p.x).toBe(192);
    expect(p.y).toBe(23 * TILE - p.h - TILE);
  });

  it('lands on a one-tile platform even for an oversized fall step', () => {
    const s = internals(scene);
    const p = s.player;
    // Bathtub prop is stamped solid at row 18, cols 4-10.
    p.x = 50;
    p.y = 119; // 25 px above the tub top
    p.vy = 0;
    // 40 px exceeds any real frame (max ~14.3 px); guards the sub-step
    // invariant in moveY against tunneling.
    s.moveY(p, 40);
    expect(p.grounded).toBe(true);
    expect(p.y).toBe(18 * TILE - p.h);
    expect(p.vy).toBe(0);
  });

  it('stops upward movement at a ceiling', () => {
    const s = internals(scene);
    const p = s.player;
    p.x = 50;
    p.y = 16;
    p.vy = -100;
    s.moveY(p, -13.7);
    expect(p.y).toBe(TILE); // snapped below the top wall (row 0)
    expect(p.vy).toBe(0);
    expect(p.grounded).toBe(false);
  });

  it('jumps with buffered input while grounded', () => {
    const s = internals(scene);
    const p = s.player;
    p.grounded = true;
    scene.pressJump();
    expect(s.jumpBuffer).toBe(JUMP_BUFFER_TIME);
    s.updateMovement(1 / 60);
    expect(p.vy).toBeLessThan(0);
    expect(p.vy).toBeGreaterThan(JUMP_VELOCITY); // gravity already applied
    expect(p.grounded).toBe(false);
    expect(soundStub.jump).toHaveBeenCalled();
  });

  it('allows a late jump within the coyote window', () => {
    const s = internals(scene);
    const p = s.player;
    p.grounded = false;
    s.coyote = COYOTE_TIME;
    scene.pressJump();
    s.updateMovement(1 / 60);
    expect(p.vy).toBeLessThan(0);
    expect(s.coyote).toBe(0);
  });

  it('reports gameover and draws the in-canvas end screen', () => {
    const s = internals(scene);
    s.lives = 1;
    s.kill('hazard');
    expect(s.status).toBe('gameover');
    expect(s.lives).toBe(0);
    expect(soundStub.gameOver).toHaveBeenCalled();
    // The end screen is pixel graphics inside the game, not a DOM popup.
    expect(s.endTexts.length).toBeGreaterThan(0);
    s.restart();
    expect(s.status).toBe('running');
    expect(s.endTexts.length).toBe(0);
  });

  it('restarts from the end screen via space or enter', () => {
    const s = internals(scene);
    s.lives = 1;
    s.kill('hazard');
    expect(s.status).toBe('gameover');
    scene.pressJump(); // space on the end screen restarts
    expect(s.status).toBe('running');
    expect(s.endTexts.length).toBe(0);

    s.lives = 1;
    s.kill('fall');
    scene.startGame(); // enter on the end screen restarts
    expect(s.status).toBe('running');
  });

  it('grabs a rope with directional input and releases with a jump', () => {
    const s = internals(scene);
    scene.jumpToRoom('first-landing'); // rope at col 15, anchor (124, 24), length 150
    const p = s.player;
    // Stand the player at the rope's hanging end (124, 174).
    p.x = 121;
    p.y = 165;
    p.vx = 0;
    p.vy = 0;
    scene.setRight(true);
    s.tryGrab();
    expect(p.grabbed).not.toBeNull();
    expect(soundStub.grab).toHaveBeenCalled();
    scene.setRight(false);

    scene.pressJump();
    s.updateGrab(1 / 60, false, false);
    expect(p.grabbed).toBeNull();
    expect(p.vy).toBe(JUMP_VELOCITY);
    expect(soundStub.jump).toHaveBeenCalled();
    expect(s.ropeCooldown).toBeGreaterThan(0);
  });

  it('climbing up moves the player along a constant-length rope', () => {
    const s = internals(scene);
    scene.jumpToRoom('first-landing'); // rope at col 15, anchor (124, 24), length 150
    const p = s.player;
    const rope = s.ropes[0];
    // Grab mid-rope: player center (124, 105.5) projects to 81.5 along the rope.
    p.x = 121;
    p.y = 100;
    p.vx = 0;
    p.vy = 0;
    scene.setRight(true);
    s.tryGrab();
    scene.setRight(false);
    expect(p.grabbed).toBe(rope);
    const startDistance = p.grabDistance;
    const startY = p.y;
    scene.setClimbUp(true);
    for (let i = 0; i < 30; i++) s.updateGrab(1 / 60, false, false);
    scene.setClimbUp(false);
    expect(rope.length).toBe(150);
    expect(p.grabDistance).toBeLessThan(startDistance);
    expect(p.y).toBeLessThan(startY);
  });

  it('attaches a mid-air grab at the touch point, not the rope end', () => {
    const s = internals(scene);
    scene.jumpToRoom('first-landing'); // rope at col 15, anchor (124, 24), length 150
    const p = s.player;
    // Player center at (124, 100): 76 px below the anchor, well above the
    // rope end at y = 174.
    p.x = 121;
    p.y = 100 - p.h / 2;
    p.vx = 0;
    p.vy = 0;
    scene.setRight(true);
    s.tryGrab();
    scene.setRight(false);
    expect(p.grabbed).not.toBeNull();
    expect(p.grabDistance).toBeCloseTo(76, 5);
    s.updateGrab(1 / 60, false, false);
    // Feet ride at the touch point (y = 100), not the rope end (y = 174).
    expect(p.y + p.h).toBeCloseTo(100, 5);
    expect(p.y + p.h).not.toBeCloseTo(174, 0);
  });

  it('climbing down clamps at the rope end', () => {
    const s = internals(scene);
    scene.jumpToRoom('first-landing'); // rope at col 15, anchor (124, 24), length 150
    const p = s.player;
    const rope = s.ropes[0];
    // Grab near the end: player center (124, 160) projects to 136.
    p.x = 121;
    p.y = 160 - p.h / 2;
    p.vx = 0;
    p.vy = 0;
    scene.setRight(true);
    s.tryGrab();
    scene.setRight(false);
    scene.setClimbDown(true);
    for (let i = 0; i < 60; i++) s.updateGrab(1 / 60, false, false);
    scene.setClimbDown(false);
    expect(p.grabDistance).toBe(rope.length);
    expect(p.y + p.h).toBeCloseTo(rope.anchorY + rope.length, 5);
  });

  it('launches the player when falling onto a bounce pad', () => {
    const s = internals(scene);
    scene.jumpToRoom('the-bedroom'); // pad at cols 16-17, row 22 (top y = 176)
    const p = s.player;
    p.x = 132; // inside the pad columns (x 128-144)
    p.y = 165; // feet exactly on the pad top line
    p.vx = 0;
    p.vy = 100;
    p.grounded = false;
    s.updateMovement(1 / 60);
    expect(p.vy).toBe(TRAMPOLINE_BOUNCE);
    expect(p.grounded).toBe(false);
    expect(soundStub.bounce).toHaveBeenCalled();
  });

  it('does not bounce a player walking on the floor across a pad', () => {
    const s = internals(scene);
    scene.jumpToRoom('the-bedroom'); // pad at cols 16-17; floor is row 23 (top y = 184)
    const p = s.player;
    p.x = 132;
    p.y = 23 * TILE - p.h; // standing on the floor, feet at 184
    p.vx = 0;
    p.vy = 0;
    p.grounded = true;
    scene.setRight(true);
    for (let i = 0; i < 30; i++) s.updateMovement(1 / 60);
    scene.setRight(false);
    expect(soundStub.bounce).not.toHaveBeenCalled();
    expect(p.vy).not.toBe(TRAMPOLINE_BOUNCE);
    expect(p.grounded).toBe(true);
    expect(p.y).toBe(23 * TILE - p.h);
  });
});
