# Jet Set Willy

A standalone Angular app containing the Jet Set Willy platformer, extracted from the AiPlayground workspace. The home route is a three.js diorama of a dim, warm 1980s game den: a wood-clad console TV as the hero, with the **real game running live on its screen** (the Phaser game renders offscreen and is mapped onto the screen as a `CanvasTexture`), a ZX Spectrum 48K in front of it as the keyboard unit, shelves of game boxes and desk clutter, all under moody cinematic light with bloom and film-grain post-processing. The flat 2D version lives at `/game`. Everything is fully self-contained: all sprites are drawn procedurally to offscreen canvases, all 3D geometry and textures are generated in code, and all sounds are synthesized with the Web Audio API (original ZX Spectrum ROM beeper tables) — there are no image or audio assets.

## Run it

```sh
npm install
npm start
```

Then open the printed URL (default `http://localhost:4200`).

`/` shows the 3D den (fixed cinematic camera with pointer parallax, arrows/WASD/Space play Willy on the TV);
`/game` shows the flat 2D game. The "Play in 2D" link in the den jumps to `/game`.

## Controls

| Key | Action |
| --- | --- |
| Arrow keys / WASD | Move left/right, climb up/down |
| Space | Jump |
| Enter | Start game |
| P | Pause / resume |
| M | Mute / unmute |
| R | Restart |

Dev aid: append `?room=<id>` to the URL (e.g. `http://localhost:4200/?room=cold-store`) to start the game and jump straight to that room.

## Layout

```
src/
  app/
    scene/
      retro-room.component.ts/.html/.scss  three.js host: canvas, HUD, keyboard input
      three/
        retro-room-scene.ts    renderer, fixed camera + drift/parallax, loop, dispose
        room.ts                floor, walls, desk, shelf, wall art, framed art, clutter
        zx-spectrum.ts         ZX Spectrum 48K hero model (40 rubber keys, stripes)
        console-tv.ts          wood-clad console TV: cabinet, bezel, controls, curved screen
        crt-screen-material.ts CRT shader: curvature, scanlines, glow, vignette
        grade-post.ts          post chain: bloom, film grade, output pass
        phaser-crt-bridge.ts   offscreen Phaser.Game -> THREE.CanvasTexture
        materials.ts           procedural canvas textures (wood, plaster, boxes, posters…)
        lighting.ts            key spot, screen spill, shelf accent + RoomEnvironment PMREM
    games/jet-set-willy/
      jet-set-willy.component.ts/.html/.scss   Phaser host component + HUD
      game/
        constants.ts      Grid/canvas sizing and palette
        rooms.ts          Room definitions and layout data
        textures.ts       Procedural sprite generation
        sound.service.ts  Web Audio beeper synthesis
        scene/
          GameScene.ts    Phaser scene: physics, input, room transitions
docs/
  jsw-coldstore-original.png   Original-game screenshot (Coldstore room)
```

## Notes

- Extracted from `AiPlayground` (Angular 22, standalone components, lazy route).
- External dependencies: [Phaser](https://phaser.io/) (`phaser ^4.3.0`) for the game and
  [three.js](https://threejs.org/) (`three ^0.187.0`) for the 3D room; both stay in lazy route
  chunks so the initial bundle is unaffected.
- The two `*.spec.ts` files are Jasmine/Karma-style tests kept from the original app for reference. They are excluded from production builds by `tsconfig.app.json`; the scaffold's Vitest runner does not support Jasmine matchers (`toBeTrue`, `jasmine.createSpy`), so `ng test` fails on them until they are ported to Vitest.