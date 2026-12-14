import * as THREE from 'three';
import { createNeonSign } from './neon-sign';

const firstMaterial = (object: THREE.Object3D): THREE.MeshStandardMaterial => {
  for (const child of object.children) {
    if (child instanceof THREE.Mesh) return child.material as THREE.MeshStandardMaterial;
  }
  throw new Error(`no mesh under ${object.name}`);
};

describe('createNeonSign', () => {
  it('builds named per-letter and per-stripe groups with distinct materials', () => {
    const { group } = createNeonSign();

    // `sinclair` has two `i`s: the repeat gets an index suffix.
    const letterNames = [
      'letter-s',
      'letter-i',
      'letter-n',
      'letter-c',
      'letter-l',
      'letter-a',
      'letter-i2',
      'letter-r',
    ];
    for (const name of letterNames) {
      const letterGroup = group.getObjectByName(name);
      expect(letterGroup).toBeInstanceOf(THREE.Group);
      expect(letterGroup!.children.length).toBeGreaterThan(0);
    }
    for (let i = 0; i < 4; i++) {
      expect(group.getObjectByName(`stripe-${i}`)).toBeInstanceOf(THREE.Group);
    }

    expect(group.getObjectByName('neon-sign-halo')).toBeInstanceOf(THREE.Mesh);
    expect(group.getObjectByName('neon-sign-wall-glow')).toBeInstanceOf(THREE.Mesh);
    const light = group.getObjectByName('neon-sign-light');
    expect(light).toBeInstanceOf(THREE.PointLight);
    expect((light as THREE.PointLight).castShadow).toBe(false);

    const cMaterial = firstMaterial(group.getObjectByName('letter-c')!);
    const sMaterial = firstMaterial(group.getObjectByName('letter-s')!);
    const stripeMaterial = firstMaterial(group.getObjectByName('stripe-0')!);
    expect(cMaterial).not.toBe(sMaterial);
    expect(cMaterial).not.toBe(stripeMaterial);
  });

  it('modulates the flickering letter while steady letters hold peak and the light tracks the aggregate', () => {
    const { group, update } = createNeonSign();
    const letterC = group.getObjectByName('letter-c')!;
    const letterS = group.getObjectByName('letter-s')!;
    const light = group.getObjectByName('neon-sign-light') as THREE.PointLight;
    const cMaterial = firstMaterial(letterC);
    const sMaterial = firstMaterial(letterS);
    const peak = sMaterial.emissiveIntensity;

    // Light starts dark; non-positive deltas are no-ops.
    expect(light.intensity).toBe(0);
    update(0);
    expect(cMaterial.emissiveIntensity).toBe(peak);
    expect(light.intensity).toBe(0);

    // 120 s at 0.3 anomalies/s: the `c` letter virtually surely visits an
    // anomaly (P(never) ~ e^-36), so the deviation check is deterministic
    // for any practical seed.
    let letterCDeviated = false;
    let maxLight = 0;
    const dt = 1 / 30;
    let elapsed = 0;
    while (elapsed < 120) {
      elapsed += dt;
      update(elapsed);
      if (cMaterial.emissiveIntensity !== peak) letterCDeviated = true;
      if (light.intensity > maxLight) maxLight = light.intensity;
      expect(sMaterial.emissiveIntensity).toBe(peak);
    }

    expect(letterCDeviated).toBe(true);
    expect(maxLight).toBeGreaterThan(0.3);
  });
});
