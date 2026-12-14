import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import {
  makeCassetteTexture,
  makeDarkPlasterTexture,
  makeFloorTexture,
  makeFramedArtTexture,
  makeGameBoxFrontTexture,
  makeGameBoxSpineTexture,
  makePaperNoteTexture,
  makeWallArtTexture,
  makeDeskWoodTexture,
  type GameBoxDesign,
} from './materials';
import { createPottedPlant } from './potted-plant';
import { createMugSteam } from './mug-steam';
import { createNeonSign, NEON_SIGN_STANDOFF } from './neon-sign';

export const ROOM_WIDTH = 4.6;
export const ROOM_DEPTH = 4.6;
export const ROOM_HEIGHT = 2.7;
export const DESK_TOP_Y = 0.75;

const WALL_Z = -ROOM_DEPTH / 2;
const NEON_SIGN_X = -1.05;
const NEON_SIGN_Y = 1.66;

const GAME_BOXES: GameBoxDesign[] = [
  { title: 'COSMIC', subtitle: 'RUNNER', bg: '#1a2a5e', accent: '#e05a18', ink: '#f2e9d0' },
  { title: 'NEON', subtitle: 'DRIFTER', bg: '#3a1444', accent: '#20c8d8', ink: '#f2e9d0' },
  { title: 'STAR', subtitle: 'HAULERS', bg: '#123a2a', accent: '#f2c200', ink: '#e8e2d0' },
];

function box(
  w: number,
  h: number,
  d: number,
  material: THREE.Material,
  x: number,
  y: number,
  z: number
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/** Upright game box: printed front + spine + plain shell. */
function gameBox(design: GameBoxDesign, w: number, h: number, d: number): THREE.Group {
  const group = new THREE.Group();
  const shell = new THREE.MeshStandardMaterial({ color: 0x2a2620, roughness: 0.75 });
  const front = new THREE.MeshStandardMaterial({
    map: makeGameBoxFrontTexture(design),
    roughness: 0.6,
  });
  const spine = new THREE.MeshStandardMaterial({
    map: makeGameBoxSpineTexture(design),
    roughness: 0.7,
  });
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [
    spine,
    shell,
    shell,
    shell,
    front,
    shell,
  ]);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
  return group;
}

export interface Room {
  group: THREE.Group;
  updateSteam: (elapsed: number) => void;
  updateNeonSign: (elapsed: number) => void;
}

export function createRoom(): Room {
  const group = new THREE.Group();
  group.name = 'room';

  // ------------------------------------------------------------------
  // Shared materials
  // ------------------------------------------------------------------
  const floorTexture = makeFloorTexture();
  floorTexture.repeat.set(3, 3);
  const floorMaterial = new THREE.MeshStandardMaterial({
    map: floorTexture,
    roughness: 0.62,
    metalness: 0,
  });

  const wallTexture = makeDarkPlasterTexture();
  wallTexture.repeat.set(2.4, 1.4);
  const wallMaterial = new THREE.MeshStandardMaterial({
    map: wallTexture,
    roughness: 0.95,
    metalness: 0,
  });

  const ceilingMaterial = new THREE.MeshStandardMaterial({ color: 0x120e0a, roughness: 0.95 });
  const trimMaterial = new THREE.MeshStandardMaterial({ color: 0x241608, roughness: 0.5 });

  const deskWoodTexture = makeDeskWoodTexture();
  const deskWoodMaterial = new THREE.MeshStandardMaterial({
    map: deskWoodTexture,
    roughness: 0.45,
    metalness: 0,
  });
  const deskLegMaterial = new THREE.MeshStandardMaterial({ color: 0x241608, roughness: 0.6 });

  // Shared cassette-tape resources: dark shell, printed label facing up.
  const cassetteShellMaterial = new THREE.MeshStandardMaterial({ color: 0x232327, roughness: 0.7 });
  const cassetteLabelMaterial = new THREE.MeshStandardMaterial({
    map: makeCassetteTexture(),
    roughness: 0.8,
  });
  const cassetteBodyGeo = new THREE.BoxGeometry(0.1, 0.011, 0.068);
  const cassetteLabelGeo = new THREE.PlaneGeometry(0.094, 0.062);
  const makeCassette = (): THREE.Group => {
    const tape = new THREE.Group();
    const shell = new THREE.Mesh(cassetteBodyGeo, cassetteShellMaterial);
    shell.castShadow = true;
    shell.receiveShadow = true;
    const label = new THREE.Mesh(cassetteLabelGeo, cassetteLabelMaterial);
    label.rotation.x = -Math.PI / 2;
    label.position.y = 0.0056;
    tape.add(shell, label);
    return tape;
  };

  // ------------------------------------------------------------------
  // Shell: floor, walls, ceiling, skirting
  // ------------------------------------------------------------------
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(ROOM_WIDTH, ROOM_DEPTH), floorMaterial);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(ROOM_WIDTH, ROOM_DEPTH), ceilingMaterial);
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = ROOM_HEIGHT;
  group.add(ceiling);

  const wallGeo = new THREE.PlaneGeometry(ROOM_WIDTH, ROOM_HEIGHT);
  const backWall = new THREE.Mesh(wallGeo, wallMaterial);
  backWall.position.set(0, ROOM_HEIGHT / 2, WALL_Z);
  backWall.receiveShadow = true;
  group.add(backWall);

  const frontWall = new THREE.Mesh(wallGeo, wallMaterial);
  frontWall.position.set(0, ROOM_HEIGHT / 2, ROOM_DEPTH / 2);
  frontWall.rotation.y = Math.PI;
  frontWall.receiveShadow = true;
  group.add(frontWall);

  const sideWallGeo = new THREE.PlaneGeometry(ROOM_DEPTH, ROOM_HEIGHT);
  const leftWall = new THREE.Mesh(sideWallGeo, wallMaterial);
  leftWall.position.set(-ROOM_WIDTH / 2, ROOM_HEIGHT / 2, 0);
  leftWall.rotation.y = Math.PI / 2;
  leftWall.receiveShadow = true;
  group.add(leftWall);

  const rightWall = new THREE.Mesh(sideWallGeo, wallMaterial);
  rightWall.position.set(ROOM_WIDTH / 2, ROOM_HEIGHT / 2, 0);
  rightWall.rotation.y = -Math.PI / 2;
  rightWall.receiveShadow = true;
  group.add(rightWall);

  const skirtH = 0.09;
  const skirtT = 0.016;
  group.add(
    box(ROOM_WIDTH, skirtH, skirtT, trimMaterial, 0, skirtH / 2, WALL_Z + skirtT / 2),
    box(ROOM_WIDTH, skirtH, skirtT, trimMaterial, 0, skirtH / 2, -WALL_Z - skirtT / 2),
    box(skirtT, skirtH, ROOM_DEPTH, trimMaterial, -ROOM_WIDTH / 2 + skirtT / 2, skirtH / 2, 0),
    box(skirtT, skirtH, ROOM_DEPTH, trimMaterial, ROOM_WIDTH / 2 - skirtT / 2, skirtH / 2, 0)
  );

  // ------------------------------------------------------------------
  // Desk (against the back wall)
  // ------------------------------------------------------------------
  const desk = new THREE.Group();
  desk.name = 'desk';
  desk.position.set(0, 0, -1.85);

  const deskTop = new THREE.Mesh(
    new RoundedBoxGeometry(1.25, 0.045, 0.78, 2, 0.006),
    deskWoodMaterial
  );
  deskTop.position.y = DESK_TOP_Y - 0.0225;
  deskTop.castShadow = true;
  deskTop.receiveShadow = true;
  desk.add(deskTop);

  const legH = DESK_TOP_Y - 0.045;
  for (const [lx, lz] of [
    [-0.575, -0.33],
    [0.575, -0.33],
    [-0.575, 0.33],
    [0.575, 0.33],
  ]) {
    desk.add(box(0.05, legH, 0.05, deskLegMaterial, lx, legH / 2, lz));
  }
  group.add(desk);

  // ------------------------------------------------------------------
  // Wall art centred above the TV
  // ------------------------------------------------------------------
  const wallArt = new THREE.Mesh(
    new THREE.PlaneGeometry(0.54, 0.405),
    new THREE.MeshStandardMaterial({ map: makeWallArtTexture(), roughness: 0.85 })
  );
  wallArt.position.set(0, 1.62, WALL_Z + 0.012);
  wallArt.receiveShadow = true;
  group.add(wallArt);

  // ------------------------------------------------------------------
  // Neon sign on the back wall, left portion above the plant
  // ------------------------------------------------------------------
  const neonSign = createNeonSign();
  neonSign.group.position.set(NEON_SIGN_X, NEON_SIGN_Y, WALL_Z + NEON_SIGN_STANDOFF);
  group.add(neonSign.group);

  // ------------------------------------------------------------------
  // Shelf right of the art: game boxes + a cassette stack
  // ------------------------------------------------------------------
  const shelfWood = new THREE.MeshStandardMaterial({ color: 0x2e1c0e, roughness: 0.6 });
  const shelf = new THREE.Group();
  shelf.name = 'shelf';
  shelf.position.set(0.52, 1.42, WALL_Z);

  const board = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.028, 0.17), shelfWood);
  board.position.set(0, 0, 0.085);
  board.castShadow = true;
  board.receiveShadow = true;
  shelf.add(board);

  for (const bx of [-0.12, 0.12]) {
    shelf.add(box(0.024, 0.09, 0.024, shelfWood, bx, -0.059, 0.05));
  }

  const boxA = gameBox(GAME_BOXES[0], 0.115, 0.175, 0.026);
  boxA.position.set(-0.105, 0.014 + 0.0875, 0.085);
  boxA.rotation.y = 0.12;
  shelf.add(boxA);

  const boxB = gameBox(GAME_BOXES[1], 0.115, 0.175, 0.026);
  boxB.position.set(0.015, 0.014 + 0.0875, 0.08);
  boxB.rotation.y = -0.08;
  shelf.add(boxB);

  const boxC = gameBox(GAME_BOXES[2], 0.105, 0.16, 0.024);
  boxC.position.set(0.125, 0.014 + 0.08, 0.085);
  boxC.rotation.set(0, -0.15, -0.16);
  shelf.add(boxC);

  for (let i = 0; i < 3; i++) {
    const tape = makeCassette();
    tape.position.set(-0.115, 0.014 + 0.0055 + i * 0.0112, 0.13);
    tape.rotation.y = 0.2 + i * 0.14;
    shelf.add(tape);
  }
  group.add(shelf);

  // ------------------------------------------------------------------
  // Small framed picture on the left wall
  // ------------------------------------------------------------------
  const frameMaterial = new THREE.MeshStandardMaterial({ color: 0x3a2a18, roughness: 0.5 });
  const framedArt = new THREE.Group();
  framedArt.name = 'framed-art';
  framedArt.position.set(-ROOM_WIDTH / 2 + 0.012, 1.5, -1.35);
  framedArt.rotation.y = Math.PI / 2;

  const frame = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.24, 0.02), frameMaterial);
  frame.castShadow = true;
  framedArt.add(frame);

  const art = new THREE.Mesh(
    new THREE.PlaneGeometry(0.26, 0.2),
    new THREE.MeshStandardMaterial({ map: makeFramedArtTexture(), roughness: 0.8 })
  );
  art.position.z = 0.011;
  framedArt.add(art);
  group.add(framedArt);

  // ------------------------------------------------------------------
  // Fiddle-leaf fig in the back-left corner, angled into the room
  // ------------------------------------------------------------------
  const plant = createPottedPlant();
  plant.position.set(-1.7, 0, -2.07);
  plant.rotation.y = 0.5;
  group.add(plant);

  // ------------------------------------------------------------------
  // Cassette tapes (stacked, front-left of the desk)
  // ------------------------------------------------------------------
  const cassette1 = makeCassette();
  cassette1.position.set(-0.42, DESK_TOP_Y + 0.0055, -1.55);
  cassette1.rotation.y = 0.35;
  group.add(cassette1);

  const cassette2 = cassette1.clone(true);
  cassette2.position.set(-0.405, DESK_TOP_Y + 0.0165, -1.54);
  cassette2.rotation.y = 0.12;
  group.add(cassette2);

  // ------------------------------------------------------------------
  // Handwritten note, left of the TV on the desk
  // ------------------------------------------------------------------
  const note = new THREE.Group();
  note.name = 'note';
  note.position.set(-0.44, DESK_TOP_Y + 0.0012, -2.02);
  note.rotation.y = 0.28;
  const noteMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.16, 0.12),
    new THREE.MeshStandardMaterial({ map: makePaperNoteTexture(), roughness: 0.9 })
  );
  noteMesh.rotation.x = -Math.PI / 2;
  noteMesh.receiveShadow = true;
  note.add(noteMesh);
  group.add(note);

  // ------------------------------------------------------------------
  // Mug of hot coffee, front-right of the desk, with rising steam
  // ------------------------------------------------------------------
  const mug = new THREE.Group();
  mug.name = 'mug';
  mug.position.set(0.42, DESK_TOP_Y, -1.62);

  const ceramic = new THREE.MeshStandardMaterial({
    color: 0xb9b2a2,
    roughness: 0.3,
    side: THREE.DoubleSide,
  });
  // Open-topped cup so the recessed coffee surface reads as "not full".
  const mugBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.037, 0.033, 0.092, 24, 1, true),
    ceramic
  );
  mugBody.position.y = 0.046;
  mugBody.castShadow = true;
  mugBody.receiveShadow = true;
  mug.add(mugBody);

  const coffee = new THREE.Mesh(
    new THREE.CircleGeometry(0.036, 24),
    new THREE.MeshStandardMaterial({ color: 0x33200f, roughness: 0.3 })
  );
  coffee.rotation.x = -Math.PI / 2;
  coffee.position.y = 0.074;
  mug.add(coffee);

  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.0065, 10, 22, Math.PI), ceramic);
  handle.position.set(0.036, 0.048, 0);
  handle.rotation.z = -Math.PI / 2;
  handle.castShadow = true;
  mug.add(handle);

  const steam = createMugSteam();
  steam.group.position.y = 0.075;
  mug.add(steam.group);
  group.add(mug);

  return { group, updateSteam: steam.update, updateNeonSign: neonSign.update };
}