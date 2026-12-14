import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import {
  CASSETTE_DECK_PLANE,
  CASSETTE_LABEL_PLANE,
  makeCassetteLabelTexture,
  makeReelDeckTexture,
} from './materials';

/**
 * Compact cassette tape, modelled on a Sinclair companion cassette: matte
 * black rounded shell with a large printed sticker on the top face — a dark
 * reel deck (black toothed hubs + tape windings) under a black label whose
 * circular reel windows and centre tape-path window are alpha holes, so the
 * deck shows through. Layer gaps of 0.2-0.3 mm keep the stack free of
 * z-fighting at the 0.05 near plane.
 *
 * Shell thickness stays 0.011 so desk/shelf stacking math is unchanged.
 * Local origin: centre of the shell; the label faces +y.
 */

const SHELL_W = 0.1;
const SHELL_H = 0.011;
const SHELL_D = 0.068;
const SHELL_TOP_Y = SHELL_H / 2;

const SHELL_COLOR = 0x17191a;
const SHELL_ROUGHNESS = 0.42;

export function createCassetteTape(): THREE.Group {
  const tape = new THREE.Group();
  tape.name = 'cassette-tape';

  const shell = new THREE.Mesh(
    new RoundedBoxGeometry(SHELL_W, SHELL_H, SHELL_D, 2, 0.0012),
    new THREE.MeshStandardMaterial({ color: SHELL_COLOR, roughness: SHELL_ROUGHNESS })
  );
  shell.castShadow = true;
  shell.receiveShadow = true;
  tape.add(shell);

  const deck = new THREE.Mesh(
    new THREE.PlaneGeometry(CASSETTE_DECK_PLANE.w, CASSETTE_DECK_PLANE.h),
    new THREE.MeshStandardMaterial({ map: makeReelDeckTexture(), roughness: 0.6 })
  );
  deck.rotation.x = -Math.PI / 2;
  deck.position.y = SHELL_TOP_Y + 0.0002;
  tape.add(deck);

  const label = new THREE.Mesh(
    new THREE.PlaneGeometry(CASSETTE_LABEL_PLANE.w, CASSETTE_LABEL_PLANE.h),
    new THREE.MeshStandardMaterial({
      map: makeCassetteLabelTexture(),
      alphaTest: 0.5,
      roughness: 0.75,
    })
  );
  label.rotation.x = -Math.PI / 2;
  label.position.y = SHELL_TOP_Y + 0.0005;
  label.receiveShadow = true;
  tape.add(label);

  return tape;
}