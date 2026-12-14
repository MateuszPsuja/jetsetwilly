import * as THREE from 'three';
import { makeMugPrintTexture } from './materials';
import { createRoom } from './room';

describe('makeMugPrintTexture', () => {
  it('builds a 512x224 canvas texture under jsdom', () => {
    const texture = makeMugPrintTexture();
    expect(texture).toBeInstanceOf(THREE.CanvasTexture);
    const image = texture.image as HTMLCanvasElement;
    expect(image.width).toBe(512);
    expect(image.height).toBe(224);
  });
});

describe('createRoom mug', () => {
  it('gives the body a print map facing the camera and the handle a plain black glaze', () => {
    const { group } = createRoom();
    const mug = group.getObjectByName('mug');
    expect(mug).toBeInstanceOf(THREE.Group);

    const body = mug!.getObjectByName('mug-body') as THREE.Mesh;
    const bodyMaterial = body.material as THREE.MeshStandardMaterial;
    expect(bodyMaterial.map).toBeInstanceOf(THREE.CanvasTexture);
    expect(body.rotation.y).toBeCloseTo(Math.PI);

    const handle = mug!.getObjectByName('mug-handle') as THREE.Mesh;
    const handleMaterial = handle.material as THREE.MeshStandardMaterial;
    expect(handleMaterial.map).toBeNull();
    expect(handleMaterial.color.getHex()).toBe(0x0b0b0d);
  });
});