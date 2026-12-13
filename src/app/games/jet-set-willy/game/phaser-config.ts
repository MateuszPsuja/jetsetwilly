import Phaser from 'phaser';
import type { Scene } from 'phaser';
import { DESIGN_W, DESIGN_H, SCALE } from './constants';

/**
 * Shared Phaser bootstrap for both hosts (2D page + offscreen CRT bridge):
 * Canvas renderer at the game's SCALE-baked design resolution, pixel-crisp
 * scaling and round pixels.
 */
export function buildPhaserConfig(
  parent: HTMLElement,
  scene: Scene[]
): Phaser.Types.Core.GameConfig {
  return {
    type: Phaser.CANVAS,
    width: DESIGN_W * SCALE,
    height: DESIGN_H * SCALE,
    parent,
    scene,
    pixelArt: true,
    backgroundColor: '#000000',
    render: {
      roundPixels: true,
    },
  };
}
