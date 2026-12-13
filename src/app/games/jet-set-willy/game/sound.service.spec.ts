import { vi } from 'vitest';
import { JetSoundService } from './sound.service';

let oscillatorCount = 0;

/** Minimal AudioContext double installed as window.AudioContext for tests. */
class FakeAudioContext {
  static instances: FakeAudioContext[] = [];
  currentTime = 0;
  state: AudioContextState = 'running';
  resumeCalls = 0;
  destination = {};

  constructor() {
    FakeAudioContext.instances.push(this);
  }

  createOscillator(): Record<string, unknown> {
    oscillatorCount++;
    return {
      type: 'square',
      frequency: { setValueAtTime: () => {}, exponentialRampToValueAtTime: () => {} },
      connect: () => {},
      start: () => {},
      stop: () => {},
    };
  }

  createGain(): Record<string, unknown> {
    return {
      gain: {
        setValueAtTime: () => {},
        linearRampToValueAtTime: () => {},
        exponentialRampToValueAtTime: () => {},
      },
      connect: () => {},
    };
  }

  resume(): Promise<void> {
    this.resumeCalls++;
    this.state = 'running';
    return Promise.resolve();
  }
}

describe('JetSoundService', () => {
  let service: JetSoundService;
  let ctx: FakeAudioContext;

  beforeEach(() => {
    vi.useFakeTimers();
    oscillatorCount = 0;
    FakeAudioContext.instances = [];
    (window as unknown as { AudioContext: unknown }).AudioContext = FakeAudioContext;
    service = new JetSoundService();
  });

  afterEach(() => {
    service.stopMusic();
    delete (window as unknown as { AudioContext: unknown }).AudioContext;
    vi.useRealTimers();
  });

  const latestCtx = (): FakeAudioContext => {
    ctx = FakeAudioContext.instances[FakeAudioContext.instances.length - 1];
    return ctx;
  };

  it('creates the audio context lazily on unlock', () => {
    expect(FakeAudioContext.instances.length).toBe(0);
    service.unlock();
    expect(FakeAudioContext.instances.length).toBe(1);
  });

  it('resumes a suspended context on unlock', () => {
    service.unlock();
    const context = latestCtx();
    context.state = 'suspended';
    service.unlock();
    expect(context.resumeCalls).toBe(1);
  });

  it('toggleMute flips the flag and gates sound effects', () => {
    service.unlock();
    expect(service.toggleMute()).toBe(true);
    service.jump();
    expect(oscillatorCount).toBe(0);
    expect(service.toggleMute()).toBe(false);
    service.jump();
    expect(oscillatorCount).toBe(1);
  });

  it('startMusic schedules beeper notes immediately and on the scheduler tick', () => {
    service.unlock();
    const context = latestCtx();
    service.startMusic('title');
    // beginMusic schedules the first lookahead burst synchronously.
    expect(oscillatorCount).toBeGreaterThan(0);
    const before = oscillatorCount;
    // Advance the audio clock so the next scheduler tick has work to do.
    context.currentTime = 1;
    vi.advanceTimersByTime(80);
    expect(oscillatorCount).toBeGreaterThan(before);
  });

  it('pauseMusic stops scheduling; resumeMusic continues from the same track', () => {
    service.unlock();
    const context = latestCtx();
    service.startMusic('game');
    context.currentTime = 1;
    vi.advanceTimersByTime(80);
    const pausedAt = oscillatorCount;
    expect(pausedAt).toBeGreaterThan(0);

    service.pauseMusic();
    context.currentTime = 5;
    vi.advanceTimersByTime(400);
    expect(oscillatorCount).toBe(pausedAt); // scheduler stopped

    service.resumeMusic();
    context.currentTime = 9;
    vi.advanceTimersByTime(80);
    expect(oscillatorCount).toBeGreaterThan(pausedAt); // playback continued
  });

  it('stopMusic clears the track so resumeMusic is a no-op', () => {
    service.unlock();
    const context = latestCtx();
    service.startMusic('game');
    service.stopMusic();
    const stoppedAt = oscillatorCount;
    service.resumeMusic();
    context.currentTime = 5;
    vi.advanceTimersByTime(400);
    expect(oscillatorCount).toBe(stoppedAt);
  });

  it('mute gates the music scheduler too', () => {
    service.unlock();
    const context = latestCtx();
    service.toggleMute();
    service.startMusic('title');
    context.currentTime = 1;
    vi.advanceTimersByTime(400);
    expect(oscillatorCount).toBe(0);
  });
});
