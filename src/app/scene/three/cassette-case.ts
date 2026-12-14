import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { makeMatrixCaseCoverTexture } from './materials';

/**
 * Empty cassette game case lying flat, cover up: a dark smoked-black
 * translucent plastic clamshell (floor, four walls, lid) with the printed
 * Matrix cover insert card lying on top of the tray, under the lid — as on
 * a cassette box the cover art faces up. Portrait box: width matched to the
 * tape's short side (0.068 m base), footprint 0.068 x 0.096 m, closed height
 * 0.0193 m base for the 0.011 m shell — all scaled 1.1x overall — and stays
 * empty (no tape mesh).
 *
 * Local origin: centre of the tray bottom; the cover faces +y.
 */

const CASE_W = 0.068;
const CASE_D = 0.096;
const FLOOR_H = 0.004;
const WALL_H = 0.011;
const WALL_T = 0.003;
const LID_H = 0.0035;
const INSERT_W = CASE_W - 0.014;
const INSERT_D = CASE_D - 0.014;

/** Whole-case uniform scale (10% bigger than the base dimensions above). */
const CASE_SCALE = 1.1;

export function createCassetteCase(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'cassette-case';
  group.scale.setScalar(CASE_SCALE);

  // Dark smoked-black translucent plastic shared by floor, walls and lid.
  const plastic = new THREE.MeshStandardMaterial({
    color: 0x0c0e0c,
    transparent: true,
    opacity: 0.5,
    roughness: 0.1,
  });

  const floor = new THREE.Mesh(
    new RoundedBoxGeometry(CASE_W, FLOOR_H, CASE_D, 2, 0.0015),
    plastic
  );
  floor.position.y = FLOOR_H / 2;
  floor.castShadow = true;
  floor.receiveShadow = true;
  group.add(floor);

  const wallGeoX = new THREE.BoxGeometry(WALL_T, WALL_H, CASE_D);
  const wallGeoZ = new THREE.BoxGeometry(CASE_W - 2 * WALL_T, WALL_H, WALL_T);
  for (const wx of [-CASE_W / 2 + WALL_T / 2, CASE_W / 2 - WALL_T / 2]) {
    const wall = new THREE.Mesh(wallGeoX, plastic);
    wall.position.set(wx, FLOOR_H + WALL_H / 2, 0);
    wall.castShadow = true;
    wall.receiveShadow = true;
    group.add(wall);
  }
  for (const wz of [-CASE_D / 2 + WALL_T / 2, CASE_D / 2 - WALL_T / 2]) {
    const wall = new THREE.Mesh(wallGeoZ, plastic);
    wall.position.set(0, FLOOR_H + WALL_H / 2, wz);
    wall.castShadow = true;
    wall.receiveShadow = true;
    group.add(wall);
  }

  // Printed insert card on top of the tray, under the clear lid; the box
  // stays empty inside.
  const insert = new THREE.Mesh(
    new THREE.PlaneGeometry(INSERT_W, INSERT_D),
    new THREE.MeshStandardMaterial({ map: makeMatrixCaseCoverTexture(), roughness: 0.55 })
  );
  insert.rotation.x = -Math.PI / 2;
  insert.position.y = FLOOR_H + WALL_H + 0.0003;
  insert.receiveShadow = true;
  group.add(insert);

  const lid = new THREE.Mesh(
    new RoundedBoxGeometry(CASE_W, LID_H, CASE_D, 2, 0.0015),
    plastic
  );
  lid.position.y = FLOOR_H + WALL_H + 0.0008 + LID_H / 2;
  // No castShadow: the shadow map cannot transmit light through the
  // translucent lid, so casting would black out the insert beneath. The tray
  // still casts the case's shadow on the desk.
  lid.receiveShadow = true;
  group.add(lid);

  return group;
}