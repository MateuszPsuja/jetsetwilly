import type { GameScene } from './scene/GameScene';

/** Keys whose browser default (page scroll) must be suppressed while playing. */
const PREVENT_DEFAULT_KEYS = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '];

/** Component-level actions the keyboard router cannot know about. */
export interface GameKeyHooks {
  /** Fired on every keydown so the host can unlock/resume audio. */
  onGesture: () => void;
  onPause: () => void;
  onMute: () => void;
  onRestart: () => void;
}

/**
 * Shared keydown router for the Jet Set Willy hosts (3D den + 2D page).
 * Movement/jump/start map straight onto the GameScene input API; pause,
 * mute and restart are delegated to the host hooks because each host wraps
 * them with its own unlock/title-screen behaviour.
 *
 * @param event.preventDefault is called for the scroll keys before routing.
 */
export function handleGameKeydown(
  event: KeyboardEvent,
  scene: GameScene | null,
  hooks: GameKeyHooks
): void {
  const key = event.key;
  if (PREVENT_DEFAULT_KEYS.includes(key)) event.preventDefault();
  hooks.onGesture();
  switch (key) {
    case 'ArrowLeft':
    case 'a':
    case 'A':
      scene?.setLeft(true);
      break;
    case 'ArrowRight':
    case 'd':
    case 'D':
      scene?.setRight(true);
      break;
    case 'ArrowUp':
    case 'w':
    case 'W':
      scene?.setClimbUp(true);
      break;
    case 'ArrowDown':
    case 's':
    case 'S':
      scene?.setClimbDown(true);
      break;
    case ' ':
      scene?.pressJump();
      break;
    case 'Enter':
      scene?.startGame();
      break;
    case 'p':
    case 'P':
      hooks.onPause();
      break;
    case 'm':
    case 'M':
      hooks.onMute();
      break;
    case 'r':
    case 'R':
      hooks.onRestart();
      break;
  }
}

/** Shared keyup router: releases movement and the variable-height jump. */
export function handleGameKeyup(scene: GameScene | null, key: string): void {
  switch (key) {
    case 'ArrowLeft':
    case 'a':
    case 'A':
      scene?.setLeft(false);
      break;
    case 'ArrowRight':
    case 'd':
    case 'D':
      scene?.setRight(false);
      break;
    case 'ArrowUp':
    case 'w':
    case 'W':
      scene?.setClimbUp(false);
      break;
    case 'ArrowDown':
    case 's':
    case 'S':
      scene?.setClimbDown(false);
      break;
    case ' ':
      scene?.releaseJump();
      break;
  }
}
