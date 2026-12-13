import { vi } from 'vitest';
import type { GameScene } from './scene/GameScene';
import { handleGameKeydown, handleGameKeyup, type GameKeyHooks } from './keyboard';

interface FakeScene {
  calls: string[];
}

const makeScene = (): FakeScene & GameScene => {
  const calls: string[] = [];
  return {
    calls,
    setLeft: (v: boolean) => calls.push(`left:${v}`),
    setRight: (v: boolean) => calls.push(`right:${v}`),
    setClimbUp: (v: boolean) => calls.push(`up:${v}`),
    setClimbDown: (v: boolean) => calls.push(`down:${v}`),
    pressJump: () => calls.push('jump'),
    releaseJump: () => calls.push('release'),
    startGame: () => calls.push('start'),
    togglePause: () => calls.push('pause'),
  } as unknown as FakeScene & GameScene;
};

const makeEvent = (key: string): KeyboardEvent =>
  ({ key, preventDefault: vi.fn() }) as unknown as KeyboardEvent;

const makeHooks = (): GameKeyHooks & { calls: string[] } => {
  const calls: string[] = [];
  return {
    calls,
    onGesture: () => calls.push('gesture'),
    onPause: () => calls.push('pause-hook'),
    onMute: () => calls.push('mute-hook'),
    onRestart: () => calls.push('restart-hook'),
  };
};

describe('handleGameKeydown', () => {
  it('routes movement keys (arrows and WASD) to the scene', () => {
    const scene = makeScene();
    const hooks = makeHooks();
    handleGameKeydown(makeEvent('ArrowLeft'), scene, hooks);
    handleGameKeydown(makeEvent('a'), scene, hooks);
    handleGameKeydown(makeEvent('D'), scene, hooks);
    handleGameKeydown(makeEvent('W'), scene, hooks);
    handleGameKeydown(makeEvent('s'), scene, hooks);
    expect(scene.calls).toEqual(['left:true', 'left:true', 'right:true', 'up:true', 'down:true']);
  });

  it('routes space, Enter, p/m/r to jump, start and hooks', () => {
    const scene = makeScene();
    const hooks = makeHooks();
    handleGameKeydown(makeEvent(' '), scene, hooks);
    handleGameKeydown(makeEvent('Enter'), scene, hooks);
    handleGameKeydown(makeEvent('P'), scene, hooks);
    handleGameKeydown(makeEvent('M'), scene, hooks);
    handleGameKeydown(makeEvent('R'), scene, hooks);
    expect(scene.calls).toEqual(['jump', 'start']);
    expect(hooks.calls.filter(c => c !== 'gesture')).toEqual([
      'pause-hook',
      'mute-hook',
      'restart-hook',
    ]);
  });

  it('fires the gesture hook on every keydown and ignores unknown keys', () => {
    const scene = makeScene();
    const hooks = makeHooks();
    handleGameKeydown(makeEvent('q'), scene, hooks);
    expect(scene.calls).toEqual([]);
    expect(hooks.calls).toEqual(['gesture']);
  });

  it('suppresses the browser default only for scroll keys', () => {
    const scene = makeScene();
    const hooks = makeHooks();
    const arrow = makeEvent('ArrowDown');
    const letter = makeEvent('a');
    handleGameKeydown(arrow, scene, hooks);
    handleGameKeydown(letter, scene, hooks);
    expect(arrow.preventDefault).toHaveBeenCalled();
    expect(letter.preventDefault).not.toHaveBeenCalled();
  });

  it('does not throw when the scene is not ready', () => {
    const hooks = makeHooks();
    expect(() => handleGameKeydown(makeEvent('ArrowLeft'), null, hooks)).not.toThrow();
  });
});

describe('handleGameKeyup', () => {
  it('releases movement and jump', () => {
    const scene = makeScene();
    handleGameKeyup(scene, 'ArrowLeft');
    handleGameKeyup(scene, 'A');
    handleGameKeyup(scene, 'ArrowRight');
    handleGameKeyup(scene, 'W');
    handleGameKeyup(scene, 'S');
    handleGameKeyup(scene, ' ');
    expect(scene.calls).toEqual([
      'left:false',
      'left:false',
      'right:false',
      'up:false',
      'down:false',
      'release',
    ]);
  });

  it('ignores other keys and a missing scene', () => {
    const scene = makeScene();
    handleGameKeyup(scene, 'Enter');
    expect(scene.calls).toEqual([]);
    expect(() => handleGameKeyup(null, 'ArrowLeft')).not.toThrow();
  });
});
