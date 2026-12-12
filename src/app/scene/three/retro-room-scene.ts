import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createLighting, type LightingRig } from './lighting';
import { createRoom, DESK_TOP_Y } from './room';
import { createZxSpectrum, ZX_RF_PORT_LOCAL } from './zx-spectrum';
import { createCrtMonitor, CRT_RF_JACK_LOCAL } from './crt-monitor';
import type { PhaserCrtBridge } from './phaser-crt-bridge';

/**
 * Owns the WebGL renderer, camera, OrbitControls and the whole diorama:
 * room, ZX Spectrum, CRT with the live game texture, and the RF cable
 * between them. The Phaser canvas texture is re-uploaded every frame.
 *
 * WebGL context loss/restore is handled internally by three's WebGLRenderer
 * (it preventDefaults the lost event and re-initialises on restore).
 */
export class RetroRoomScene {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera: THREE.PerspectiveCamera;
  private readonly controls: OrbitControls;
  private readonly lighting: LightingRig;
  private readonly crtMaterial: THREE.ShaderMaterial;
  private readonly bridge: PhaserCrtBridge;
  private readonly host: HTMLElement;
  private readonly startTime = performance.now();
  private readonly resizeObserver: ResizeObserver;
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
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;

    this.scene.background = new THREE.Color(0x0b0d13);

    this.camera = new THREE.PerspectiveCamera(48, 1, 0.05, 30);
    this.camera.position.set(0.78, 1.22, -0.28);

    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.target.set(0, 0.84, -1.8);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.065;
    this.controls.enablePan = false;
    this.controls.rotateSpeed = 0.75;
    this.controls.zoomSpeed = 0.9;
    // Clamped so the camera can never leave the room or dip under the desk.
    this.controls.minDistance = 0.55;
    this.controls.maxDistance = 2.4;
    this.controls.minPolarAngle = 0.8;
    this.controls.maxPolarAngle = 1.45;
    this.controls.minAzimuthAngle = -1.05;
    this.controls.maxAzimuthAngle = 1.05;
    this.controls.update();

    this.lighting = createLighting(this.scene, this.renderer);
    this.scene.add(createRoom());

    // Hero model: ZX Spectrum 48K, angled towards the default camera.
    const spectrum = createZxSpectrum();
    spectrum.position.set(-0.32, DESK_TOP_Y, -1.8);
    spectrum.rotation.y = 0.38;
    this.scene.add(spectrum);

    // CRT beside it, screen facing the default camera.
    const crt = createCrtMonitor(bridge.texture, bridge.resolution);
    crt.group.position.set(0.31, DESK_TOP_Y, -1.96);
    crt.group.rotation.y = 0.24;
    this.scene.add(crt.group);
    this.crtMaterial = crt.material;

    // Cool glow spilling from the tube onto the desk.
    const screenGlow = new THREE.PointLight(0xbcd2ff, 1.6, 1.8, 2);
    screenGlow.position.set(0.38, 0.95, -1.66);
    this.scene.add(screenGlow);

    this.scene.add(this.buildRfCable(spectrum, crt.group));

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(this.host);
    this.resize();

    this.renderer.setAnimationLoop(() => {
      if (this.disposed) return;
      this.controls.update();
      this.crtMaterial.uniforms['uTime'].value = (performance.now() - this.startTime) / 1000;
      this.bridge.texture.needsUpdate = true;
      this.renderer.render(this.scene, this.camera);
      if (!this.readyFired) {
        this.readyFired = true;
        onReady();
      }
    });
  }

  /** Curved RF cable from the Spectrum's rear port to the CRT's side jack. */
  private buildRfCable(spectrum: THREE.Group, crt: THREE.Group): THREE.Mesh {
    spectrum.updateMatrixWorld(true);
    crt.updateMatrixWorld(true);
    const from = spectrum.localToWorld(ZX_RF_PORT_LOCAL.clone());
    const to = crt.localToWorld(CRT_RF_JACK_LOCAL.clone());
    const curve = new THREE.CatmullRomCurve3(
      [
        from,
        new THREE.Vector3(-0.32, DESK_TOP_Y + 0.013, -2.0),
        new THREE.Vector3(-0.14, DESK_TOP_Y + 0.012, -2.06),
        new THREE.Vector3(0.0, DESK_TOP_Y + 0.04, -2.02),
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
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.renderer.setAnimationLoop(null);
    this.resizeObserver.disconnect();
    this.controls.dispose();
    this.lighting.dispose();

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