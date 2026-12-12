import Phaser from 'phaser';
import * as THREE from 'three';
import { JetSoundService } from '../../games/jet-set-willy/game/sound.service';
import {
  GameScene,
  type GameEvents,
} from '../../games/jet-set-willy/game/scene/GameScene';
import { DESIGN_W, DESIGN_H, SCALE } from '../../games/jet-set-willy/game/constants';

/**
 * Runs the real Phaser Jet Set Willy game offscreen (Canvas renderer at the
 * proven SCALE=3 resolution baked into GameScene's camera zoom) and exposes
 * its canvas as a THREE.CanvasTexture for the CRT screen.
 */
export interface PhaserCrtBridge {
  readonly texture: THREE.CanvasTexture;
  readonly resolution: THREE.Vector2;
  readonly game: Phaser.Game;
  readonly scene: GameScene;
  dispose(): void;
}

export function createPhaserCrtBridge(
  sound: JetSoundService,
  events: GameEvents
): PhaserCrtBridge {
  const width = DESIGN_W * SCALE;
  const height = DESIGN_H * SCALE;

  // Offscreen holder so ScaleManager measures a real (if unseen) parent.
  const holder = document.createElement('div');
  holder.style.cssText = [
    'position:fixed',
    'left:-10000px',
    'top:0',
    `width:${width}px`,
    `height:${height}px`,
    'overflow:hidden',
    'pointer-events:none',
    'opacity:0',
  ].join(';');
  holder.setAttribute('aria-hidden', 'true');
  document.body.appendChild(holder);

  const scene = new GameScene(sound, events);
  const game = new Phaser.Game({
    type: Phaser.CANVAS,
    width,
    height,
    parent: holder,
    scene: [scene],
    pixelArt: true,
    backgroundColor: '#000000',
    render: {
      roundPixels: true,
    },
  });

  const resolution = new THREE.Vector2(width, height);

  // Phaser boots synchronously once the document is interactive (always the
  // case inside a running Angular app), so game.canvas is normally present
  // here; the READY fallback covers any deferred boot.
  const source = game.canvas;
  const texture = new THREE.CanvasTexture(source ?? document.createElement('canvas'));
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;

  if (!source) {
    game.events.once(Phaser.Core.Events.READY, () => {
      texture.image = game.canvas;
      texture.needsUpdate = true;
    });
  }

  return {
    texture,
    resolution,
    game,
    scene,
    dispose(): void {
      texture.dispose();
      game.destroy(true, false);
      holder.remove();
    },
  };
}