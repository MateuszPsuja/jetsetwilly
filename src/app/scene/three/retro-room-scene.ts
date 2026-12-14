import * as THREE from 'three';
import { createLighting, type LightingRig } from './lighting';
import { createRoom, DESK_TOP_Y } from './room';
import { createZxSpectrum, ZX_RF_PORT_LOCAL } from './zx-spectrum';
import { createConsoleTv, TV_RF_JACK_LOCAL } from './console-tv';
import { createGradePost, type GradePost } from './grade-post';
import type { PhaserCrtBridge } from './phaser-crt-bridge';

const BASE_FOV = 52;
const BASE_POSITION = new THREE.Vector3(0.44, 1.22, -0.72);
const LOOK_TARGET = new THREE.Vector3(0, 1.12, -1.95);
const PARALLAX_MAX = 0.06;

/**
 * Owns the WebGL renderer, the fixed cinematic camera and the whole diorama:
 * den room, console TV with the live game texture, ZX Spectrum, and the RF
 * cable between them. The camera idles with a slow drift and reacts to the
 * pointer with subtle parallax. The Phaser canvas texture is re-uploaded
 * every frame and the scene is rendered through the bloom/grade composer.
 *
 * WebGL context loss/restore is handled internally by three's WebGLRenderer
 * (it preventDefaults the lost event and re-initialises on restore).
 */
export class RetroRoomScene {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera: THREE.PerspectiveCamera;
  private readonly lighting: LightingRig;
  private readonly grade: GradePost;
  private readonly roomUpdateSteam: (elapsed: number) => void;
  private readonly roomUpdateNeonSign: (elapsed: number) => void;
  private readonly crtMaterial: THREE.ShaderMaterial;
  private readonly bridge: PhaserCrtBridge;
  private readonly host: HTMLElement;
  private readonly startTime = performance.now();
  private readonly resizeObserver: ResizeObserver;
  private readonly basePosition = new THREE.Vector3();
  private readonly lookAt = new THREE.Vector3();
  private readonly pointerTarget = new THREE.Vector2();
  private readonly pointerCurrent = new THREE.Vector2();
  private readonly onPointerMove = (event: PointerEvent): void => {
    if (event.pointerType === 'touch') return;
    const rect = this.host.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    this.pointerTarget.set(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      -(((event.clientY - rect.top) / rect.height) * 2 - 1)
    );
  };
  private readyFired = false;
  private disposed = false;

  constructor(
    canvas: HTMLCanvasElement,
    bridge: PhaserCrtBridge,
    onReady: () => void
  ) {
    this.bridge = bridge;
    this.host = canvas.parentElement ?? canvas;

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;

    this.camera = new THREE.PerspectiveCamera(BASE_FOV, 1, 0.05, 30);
    this.basePosition.copy(BASE_POSITION);
    this.lookAt.copy(LOOK_TARGET);
    this.camera.position.copy(this.basePosition);
    this.camera.lookAt(this.lookAt);

    this.lighting = createLighting(this.scene, this.renderer);
    const room = createRoom();
    this.scene.add(room.group);
    this.roomUpdateSteam = room.updateSteam;
    this.roomUpdateNeonSign = room.updateNeonSign;

    // Hero model: wood-clad console TV, screen angled towards the camera.
    const tv = createConsoleTv(bridge.texture, bridge.resolution);
    tv.group.position.set(0.05, DESK_TOP_Y, -1.97);
    tv.group.rotation.y = 0.12;
    this.scene.add(tv.group);
    this.crtMaterial = tv.material;

    // ZX Spectrum 48K in front of the screen, keyboard unit style.
    const spectrum = createZxSpectrum();
    spectrum.position.set(0.02, DESK_TOP_Y, -1.6);
    spectrum.rotation.y = 0.1;
    this.scene.add(spectrum);

    this.scene.add(this.buildRfCable(spectrum, tv.group));

    this.grade = createGradePost(this.renderer, this.scene, this.camera);

    if (!window.matchMedia('(pointer: coarse)').matches) {
      this.host.addEventListener('pointermove', this.onPointerMove);
    }

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(this.host);
    this.resize();

    this.renderer.setAnimationLoop(() => {
      if (this.disposed) return;
      const elapsed = (performance.now() - this.startTime) / 1000;

      // Idle drift + pointer parallax on top of the fixed base pose.
      this.pointerCurrent.lerp(this.pointerTarget, 0.045);
      const driftX = Math.sin(elapsed * 0.21) * 0.014;
      const driftY = Math.sin(elapsed * 0.17 + 1.3) * 0.011;
      const driftZ = Math.sin(elapsed * 0.13 + 2.1) * 0.012;
      this.camera.position.set(
        this.basePosition.x + driftX + this.pointerCurrent.x * PARALLAX_MAX,
        this.basePosition.y + driftY + this.pointerCurrent.y * PARALLAX_MAX * 0.66,
        this.basePosition.z + driftZ
      );
      this.lookAt.set(
        LOOK_TARGET.x + Math.sin(elapsed * 0.11 + 0.7) * 0.012,
        LOOK_TARGET.y + Math.sin(elapsed * 0.19 + 2.6) * 0.01,
        LOOK_TARGET.z
      );
      this.camera.lookAt(this.lookAt);

      this.crtMaterial.uniforms['uTime'].value = elapsed;
      this.bridge.texture.needsUpdate = true;
      this.roomUpdateSteam(elapsed);
      this.roomUpdateNeonSign(elapsed);
      this.grade.updateTime(elapsed);
      this.grade.render();
      if (!this.readyFired) {
        this.readyFired = true;
        onReady();
      }
    });
  }

  /** Curved RF cable from the Spectrum's rear port to the TV's side jack. */
  private buildRfCable(spectrum: THREE.Group, tv: THREE.Group): THREE.Mesh {
    spectrum.updateMatrixWorld(true);
    tv.updateMatrixWorld(true);
    const from = spectrum.localToWorld(ZX_RF_PORT_LOCAL.clone());
    const to = tv.localToWorld(TV_RF_JACK_LOCAL.clone());
    const curve = new THREE.CatmullRomCurve3(
      [
        from,
        new THREE.Vector3(-0.3, DESK_TOP_Y + 0.012, -1.78),
        new THREE.Vector3(-0.32, DESK_TOP_Y + 0.012, -1.96),
        new THREE.Vector3(-0.3, DESK_TOP_Y + 0.05, -2.06),
        new THREE.Vector3(-0.285, DESK_TOP_Y + 0.12, -2.02),
        to,
      ],
      false,
      'catmullrom',
      0.5
    );
    const cable = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 48, 0.0035, 8, false),
      new THREE.MeshStandardMaterial({ color: 0x26262a, roughness: 0.75 })
    );
    cable.castShadow = true;
    cable.name = 'rf-cable';
    return cable;
  }

  private resize(): void {
    const width = this.host.clientWidth;
    const height = this.host.clientHeight;
    if (width === 0 || height === 0) return;
    this.renderer.setSize(width, height, false);

    const aspect = width / height;
    let fov = BASE_FOV;
    let pull = 1;
    if (aspect < 1) {
      // Tall viewports: widen slightly and pull back so the TV stays framed.
      fov = 56;
      pull = Math.min(1.3, Math.max(1, 0.66 / aspect));
    }
    this.basePosition
      .copy(LOOK_TARGET)
      .addScaledVector(
        new THREE.Vector3().subVectors(BASE_POSITION, LOOK_TARGET),
        pull
      );

    this.camera.fov = fov;
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
    this.grade.setSize(width, height);
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.renderer.setAnimationLoop(null);
    this.resizeObserver.disconnect();
    this.host.removeEventListener('pointermove', this.onPointerMove);
    this.lighting.dispose();
    this.grade.dispose();

    this.scene.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      object.geometry.dispose();
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      for (const material of materials) disposeMaterial(material);
    });
    this.scene.clear();
    this.renderer.dispose();
  }
}

const TEXTURE_SLOTS = [
  'map',
  'normalMap',
  'roughnessMap',
  'metalnessMap',
  'emissiveMap',
  'alphaMap',
  'aoMap',
  'bumpMap',
  'displacementMap',
] as const;

function disposeMaterial(material: THREE.Material): void {
  for (const slot of TEXTURE_SLOTS) {
    const texture = (material as unknown as Record<string, THREE.Texture | null>)[slot];
    texture?.dispose();
  }
  material.dispose();
}