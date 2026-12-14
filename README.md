# Jet Set Willy

A browser remake of the 1984 classic, built with Angular, Phaser and three.js — with a 3D den where the game runs live on a CRT.

**Live demo:** <https://mateuszpsuja.github.io/jetsetwilly/>

![The 3D den with the game running on the console TV](docs/screenshots/den.png)

![The 2D platformer](docs/screenshots/game.png)

The home route is a three.js diorama of a dim, warm 1980s game den: a wood-clad console TV as the hero, with the **real game running live on its screen** (the Phaser game renders offscreen and is mapped onto the screen as a `CanvasTexture`), a ZX Spectrum 48K in front of it as the keyboard unit, shelves of game boxes and desk clutter, all under moody cinematic light with bloom and film-grain post-processing. The flat 2D version lives at `/#/game`. Everything is fully self-contained: all sprites are drawn procedurally to offscreen canvases, all 3D geometry and textures are generated in code, and all sounds are synthesized with the Web Audio API (original ZX Spectrum ROM beeper tables) — there are no image or audio assets.

## Controls

| Key | Action |
| --- | --- |
| Arrow keys / WASD | Move left/right, climb up/down |
| Space | Jump |
| Enter | Start game |
| P | Pause / resume |
| M | Mute / unmute |
| R | Restart |

Dev aid: append `?room=<id>` inside the hash (e.g. `http://localhost:4200/#/game?room=cold-store`) to start the game and jump straight to that room.

## Run it

```sh
npm install
npm start
```

Then open the printed URL (default `http://localhost:4200`).

`/#/` shows the 3D den (fixed cinematic camera with pointer parallax, arrows/WASD/Space play Willy on the TV); `/#/game` shows the flat 2D game. The "Play in 2D" link in the den jumps to `/#/game`.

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

## Deployment

The site is published to GitHub Pages with GitHub Actions (`.github/workflows/deploy.yml`): every push to `main` builds with `--base-href /jetsetwilly/` and deploys `dist/jet-set-willy/browser` via `actions/deploy-pages`. Enable it once in the repo under **Settings → Pages → Source: GitHub Actions**.

Routing uses hash URLs (`withHashLocation()`), so deep links like `/#/game` survive GitHub Pages' static hosting without any server-side rewrite rules.

## Credits & license

Inspired by the original *Jet Set Willy* (1984, Software Projects) — see [`docs/jsw-coldstore-original.png`](docs/jsw-coldstore-original.png) for a reference shot.

- [Phaser](https://phaser.io/) for the 2D game
- [three.js](https://threejs.org/) for the 3D den

Released under the [MIT License](LICENSE).