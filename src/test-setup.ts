/**
 * Global test setup (see `setupFiles` in the test target of angular.json).
 *
 * jsdom never exposes `CanvasRenderingContext2D` as a window global, but
 * Phaser feature-detects it via `!!window.CanvasRenderingContext2D` when a
 * game boots and aborts the CANVAS renderer when it is missing. With
 * @napi-rs/canvas installed, jsdom can create real 2D contexts, so we expose
 * a constructor for the global to let the feature detection pass.
 */
const win = window as unknown as Record<string, unknown>;
if (!win['CanvasRenderingContext2D']) {
  const ctx = document.createElement('canvas').getContext('2d');
  if (ctx) win['CanvasRenderingContext2D'] = ctx.constructor;
}

// jsdom never fires load/error events for <img> elements (including data:
// URLs), so Phaser's TextureManager waits forever for its three default
// base64 textures and the game loop never starts. Emulate a successful load.
const imageSrc = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src');
if (imageSrc?.set) {
  Object.defineProperty(HTMLImageElement.prototype, 'src', {
    configurable: true,
    get(this: HTMLImageElement): string {
      return imageSrc.get?.call(this) ?? '';
    },
    set(this: HTMLImageElement, value: string): void {
      imageSrc.set?.call(this, value);
      setTimeout(() => this.dispatchEvent(new Event('load')), 0);
    },
  });
}

// jsdom only provides requestAnimationFrame with pretendToBeVisual; Phaser's
// game loop needs it to tick scenes in the test environment.
if (!win['requestAnimationFrame']) {
  win['requestAnimationFrame'] = (callback: FrameRequestCallback): number =>
    setTimeout(() => callback(performance.now()), 16) as unknown as number;
  win['cancelAnimationFrame'] = (handle: number): void => {
    clearTimeout(handle);
  };
}