import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import {
  makeCassetteTexture,
  makeFloorTexture,
  makePosterTexture,
  makeRugTexture,
  makeSkyTexture,
  makeWallTexture,
  makeDeskWoodTexture,
} from './materials';

export const ROOM_WIDTH = 4.6;
export const ROOM_DEPTH = 4.6;
export const ROOM_HEIGHT = 2.7;
export const DESK_TOP_Y = 0.75;

const WALL_Z = -ROOM_DEPTH / 2;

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

export function createRoom(): THREE.Group {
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

  const wallTexture = makeWallTexture();
  wallTexture.repeat.set(2.4, 1.4);
  const wallMaterial = new THREE.MeshStandardMaterial({
    map: wallTexture,
    roughness: 0.92,
    metalness: 0,
  });

  const ceilingMaterial = new THREE.MeshStandardMaterial({ color: 0xe6e1d5, roughness: 0.95 });
  const trimMaterial = new THREE.MeshStandardMaterial({ color: 0xdcd5c4, roughness: 0.4 });

  const deskWoodTexture = makeDeskWoodTexture();
  const deskWoodMaterial = new THREE.MeshStandardMaterial({
    map: deskWoodTexture,
    roughness: 0.45,
    metalness: 0,
  });
  const deskLegMaterial = new THREE.MeshStandardMaterial({ color: 0x4a2f1a, roughness: 0.6 });
  const chairWoodMaterial = new THREE.MeshStandardMaterial({ color: 0x6b4326, roughness: 0.55 });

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
  desk.position.set(0, 0, -1.93);

  const deskTop = new THREE.Mesh(
    new RoundedBoxGeometry(1.25, 0.045, 0.62, 2, 0.006),
    deskWoodMaterial
  );
  deskTop.position.y = DESK_TOP_Y - 0.0225;
  deskTop.castShadow = true;
  deskTop.receiveShadow = true;
  desk.add(deskTop);

  const legH = DESK_TOP_Y - 0.045;
  for (const [lx, lz] of [
    [-0.575, -0.26],
    [0.575, -0.26],
    [-0.575, 0.26],
    [0.575, 0.26],
  ]) {
    desk.add(box(0.05, legH, 0.05, deskLegMaterial, lx, legH / 2, lz));
  }
  group.add(desk);

  // ------------------------------------------------------------------
  // Chair (pulled up to the desk, slightly askew)
  // ------------------------------------------------------------------
  const chair = new THREE.Group();
  chair.name = 'chair';
  chair.position.set(-0.42, 0, -1.12);
  chair.rotation.y = 0.85;

  const seat = new THREE.Mesh(
    new RoundedBoxGeometry(0.42, 0.04, 0.42, 2, 0.01),
    chairWoodMaterial
  );
  seat.position.y = 0.44;
  seat.castShadow = true;
  seat.receiveShadow = true;
  chair.add(seat);

  for (const [cx, cz] of [
    [-0.18, -0.18],
    [0.18, -0.18],
    [-0.18, 0.18],
    [0.18, 0.18],
  ]) {
    chair.add(box(0.035, 0.44, 0.035, chairWoodMaterial, cx, 0.22, cz));
  }
  // Backrest: two stiles + two slats, on the +z side (sitter faces the desk).
  chair.add(box(0.035, 0.42, 0.035, chairWoodMaterial, -0.18, 0.65, 0.18));
  chair.add(box(0.035, 0.42, 0.035, chairWoodMaterial, 0.18, 0.65, 0.18));
  chair.add(box(0.395, 0.09, 0.025, chairWoodMaterial, 0, 0.79, 0.18));
  chair.add(box(0.395, 0.07, 0.025, chairWoodMaterial, 0, 0.62, 0.18));
  group.add(chair);

  // ------------------------------------------------------------------
  // Rug
  // ------------------------------------------------------------------
  const rug = new THREE.Mesh(
    new THREE.CircleGeometry(1.15, 48),
    new THREE.MeshStandardMaterial({ map: makeRugTexture(), roughness: 0.95 })
  );
  rug.rotation.x = -Math.PI / 2;
  rug.position.set(0, 0.004, -1.35);
  rug.receiveShadow = true;
  group.add(rug);

  // ------------------------------------------------------------------
  // Window on the left wall (dusk sky, warm key light comes from here)
  // ------------------------------------------------------------------
  const windowGroup = new THREE.Group();
  windowGroup.name = 'window';
  windowGroup.position.set(-ROOM_WIDTH / 2 + 0.01, 1.55, -0.35);
  windowGroup.rotation.y = Math.PI / 2;

  const frameMaterial = new THREE.MeshStandardMaterial({ color: 0xe9e3d3, roughness: 0.35 });
  const openW = 1.05;
  const openH = 1.25;
  const frameT = 0.06;
  const frameD = 0.055;
  windowGroup.add(
    box(openW + frameT * 2, frameT, frameD, frameMaterial, 0, openH / 2 + frameT / 2, 0),
    box(openW + frameT * 2, frameT, frameD, frameMaterial, 0, -openH / 2 - frameT / 2, 0),
    box(frameT, openH, frameD, frameMaterial, -openW / 2 - frameT / 2, 0, 0),
    box(frameT, openH, frameD, frameMaterial, openW / 2 + frameT / 2, 0, 0),
    // Mullions.
    box(0.028, openH, 0.03, frameMaterial, 0, 0, 0.01),
    box(openW, 0.028, 0.03, frameMaterial, 0, 0.08, 0.01)
  );

  const sky = new THREE.Mesh(
    new THREE.PlaneGeometry(openW, openH),
    new THREE.MeshBasicMaterial({ map: makeSkyTexture() })
  );
  sky.material.color.setRGB(1.45, 1.45, 1.45);
  sky.position.z = -0.02;
  windowGroup.add(sky);

  // Sill (protrudes into the room, local +z).
  windowGroup.add(box(openW + 0.16, 0.028, 0.1, frameMaterial, 0, -openH / 2 - frameT - 0.014, 0.02));
  group.add(windowGroup);

  // ------------------------------------------------------------------
  // Wall poster above the desk
  // ------------------------------------------------------------------
  const poster = new THREE.Mesh(
    new THREE.PlaneGeometry(0.52, 0.7),
    new THREE.MeshStandardMaterial({ map: makePosterTexture(), roughness: 0.85 })
  );
  poster.position.set(-0.02, 1.6, WALL_Z + 0.012);
  poster.receiveShadow = true;
  group.add(poster);

  // ------------------------------------------------------------------
  // Desk lamp (oxblood metal, warm bulb) + its point light
  // ------------------------------------------------------------------
  const lamp = new THREE.Group();
  lamp.name = 'lamp';
  lamp.position.set(-0.5, DESK_TOP_Y, -2.06);

  const lampMetal = new THREE.MeshStandardMaterial({
    color: 0x7a2318,
    roughness: 0.35,
    metalness: 0.55,
    side: THREE.DoubleSide,
  });
  const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.062, 0.018, 24), lampMetal);
  lampBase.position.y = 0.009;
  lampBase.castShadow = true;
  lamp.add(lampBase);

  const lampStem = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.3, 12), lampMetal);
  lampStem.position.y = 0.168;
  lampStem.castShadow = true;
  lamp.add(lampStem);

  const shade = new THREE.Mesh(
    new THREE.CylinderGeometry(0.03, 0.078, 0.09, 24, 1, true),
    lampMetal
  );
  shade.position.set(0.012, 0.33, 0.014);
  shade.rotation.set(0.28, 0, -0.18);
  shade.castShadow = true;
  lamp.add(shade);

  const bulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.021, 16, 12),
    new THREE.MeshStandardMaterial({
      color: 0xfff2d8,
      emissive: 0xffc47e,
      emissiveIntensity: 2.4,
      roughness: 0.4,
    })
  );
  bulb.position.set(0.016, 0.305, 0.02);
  lamp.add(bulb);
  group.add(lamp);

  const lampLight = new THREE.PointLight(0xff9e5e, 1.8, 1.7, 2);
  lampLight.position.set(-0.484, DESK_TOP_Y + 0.305, -2.04);
  group.add(lampLight);

  // ------------------------------------------------------------------
  // Cassette tapes (stacked, front-left of the desk)
  // ------------------------------------------------------------------
  const cassetteShell = new THREE.MeshStandardMaterial({ color: 0x232327, roughness: 0.7 });
  const cassetteLabel = new THREE.MeshStandardMaterial({
    map: makeCassetteTexture(),
    roughness: 0.8,
  });
  const cassetteGeo = new THREE.BoxGeometry(0.1, 0.011, 0.068);
  const labelGeo = new THREE.PlaneGeometry(0.094, 0.062);

  const cassette1 = new THREE.Group();
  const shell1 = new THREE.Mesh(cassetteGeo, cassetteShell);
  shell1.castShadow = true;
  shell1.receiveShadow = true;
  const label1 = new THREE.Mesh(labelGeo, cassetteLabel);
  label1.rotation.x = -Math.PI / 2;
  label1.position.y = 0.0056;
  cassette1.add(shell1, label1);
  cassette1.position.set(-0.5, DESK_TOP_Y + 0.0055, -1.71);
  cassette1.rotation.y = 0.35;
  group.add(cassette1);

  const cassette2 = cassette1.clone(true);
  cassette2.position.set(-0.485, DESK_TOP_Y + 0.0165, -1.7);
  cassette2.rotation.y = 0.12;
  group.add(cassette2);

  // ------------------------------------------------------------------
  // Mug of (cold) coffee, front-right of the desk
  // ------------------------------------------------------------------
  const mug = new THREE.Group();
  mug.name = 'mug';
  mug.position.set(0.55, DESK_TOP_Y, -1.7);

  const ceramic = new THREE.MeshStandardMaterial({ color: 0xd9d3c3, roughness: 0.25 });
  const mugBody = new THREE.Mesh(new THREE.CylinderGeometry(0.037, 0.033, 0.092, 24), ceramic);
  mugBody.position.y = 0.046;
  mugBody.castShadow = true;
  mugBody.receiveShadow = true;
  mug.add(mugBody);

  const coffee = new THREE.Mesh(
    new THREE.CircleGeometry(0.031, 20),
    new THREE.MeshStandardMaterial({ color: 0x241408, roughness: 0.15 })
  );
  coffee.rotation.x = -Math.PI / 2;
  coffee.position.y = 0.084;
  mug.add(coffee);

  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.0065, 10, 22, Math.PI), ceramic);
  handle.position.set(0.036, 0.048, 0);
  handle.rotation.z = -Math.PI / 2;
  handle.castShadow = true;
  mug.add(handle);
  group.add(mug);

  return group;
}