import { createNeonFlicker, type FlickerState, type NeonFlickerConfig } from './neon-flicker';

const DT = 1 / 120;

const makeConfig = (overrides: Partial<NeonFlickerConfig> = {}): NeonFlickerConfig => ({
  enabled: true,
  flickerFrequency: 1.5,
  seed: 1234,
  ...overrides,
});

describe('createNeonFlicker', () => {
  it('keeps every level inside [dropoutMin, maxIntensity]', () => {
    const flicker = createNeonFlicker(makeConfig());
    flicker.addTarget('a');
    let elapsed = 0;
    while (elapsed < 120) {
      flicker.update(DT);
      elapsed += DT;
      const level = flicker.getLevel('a');
      expect(level).toBeGreaterThanOrEqual(0.05);
      expect(level).toBeLessThanOrEqual(1.0);
    }
  });

  it('holds sputter runs within [150, 400] ms and dropout runs within [500, 1500] ms', () => {
    const flicker = createNeonFlicker(makeConfig({ seed: 99 }));
    flicker.addTarget('a');
    const sputterRuns: number[] = [];
    const dropoutRuns: number[] = [];
    let current: FlickerState = flicker.getState('a');
    let currentStart = 0;
    let elapsed = 0;
    while (elapsed < 240) {
      flicker.update(DT);
      elapsed += DT;
      const state = flicker.getState('a');
      if (state !== current) {
        const duration = elapsed - currentStart;
        if (current === 'sputter') sputterRuns.push(duration);
        if (current === 'dropout') dropoutRuns.push(duration);
        current = state;
        currentStart = elapsed;
      }
    }
    expect(sputterRuns.length).toBeGreaterThan(5);
    expect(dropoutRuns.length).toBeGreaterThan(2);
    for (const duration of sputterRuns) {
      expect(duration).toBeGreaterThanOrEqual(0.15 - DT);
      expect(duration).toBeLessThanOrEqual(0.4 + DT);
    }
    for (const duration of dropoutRuns) {
      expect(duration).toBeGreaterThanOrEqual(0.5 - DT);
      expect(duration).toBeLessThanOrEqual(1.5 + DT);
    }
  });

  it('returns to maxIntensity after each anomaly and holds residual glow in dropout', () => {
    const flicker = createNeonFlicker(makeConfig({ seed: 7 }));
    flicker.addTarget('a');
    let elapsed = 0;
    let sawAnomaly = false;
    while (elapsed < 120) {
      flicker.update(DT);
      elapsed += DT;
      const state = flicker.getState('a');
      const level = flicker.getLevel('a');
      if (state === 'steady') {
        expect(level).toBe(1.0);
      } else {
        sawAnomaly = true;
        if (state === 'dropout') {
          expect(level).toBeGreaterThanOrEqual(0.05);
          expect(level).toBeLessThanOrEqual(0.15);
        } else {
          expect(level).toBeGreaterThanOrEqual(0.2);
          expect(level).toBeLessThanOrEqual(1.0);
        }
      }
    }
    expect(sawAnomaly).toBe(true);
  });

  it('pins levels and never transitions when disabled, and resumes when re-enabled', () => {
    const flicker = createNeonFlicker(makeConfig({ enabled: false, seed: 5 }));
    flicker.addTarget('a');
    flicker.addTarget('b');
    let elapsed = 0;
    while (elapsed < 60) {
      flicker.update(DT);
      elapsed += DT;
      expect(flicker.getLevel('a')).toBe(1.0);
      expect(flicker.getLevel('b')).toBe(1.0);
      expect(flicker.getState('a')).toBe('steady');
      expect(flicker.getState('b')).toBe('steady');
      expect(flicker.getAggregateLevel()).toBe(1.0);
    }

    flicker.setEnabled(true);
    let sawAnomaly = false;
    elapsed = 0;
    while (elapsed < 60) {
      flicker.update(DT);
      elapsed += DT;
      if (flicker.getState('a') !== 'steady' || flicker.getState('b') !== 'steady') {
        sawAnomaly = true;
      }
    }
    expect(sawAnomaly).toBe(true);

    // Disabling mid-anomaly pins everything back at peak immediately.
    flicker.setEnabled(false);
    expect(flicker.getLevel('a')).toBe(1.0);
    expect(flicker.getLevel('b')).toBe(1.0);
    expect(flicker.getState('a')).toBe('steady');
  });

  it('evolves targets independently and averages them in the aggregate', () => {
    const flicker = createNeonFlicker(makeConfig({ seed: 42 }));
    flicker.addTarget('a');
    flicker.addTarget('b');
    let diverged = false;
    let elapsed = 0;
    while (elapsed < 60) {
      flicker.update(DT);
      elapsed += DT;
      const a = flicker.getLevel('a');
      const b = flicker.getLevel('b');
      expect(flicker.getAggregateLevel()).toBeCloseTo((a + b) / 2, 10);
      if (a !== b) diverged = true;
    }
    expect(diverged).toBe(true);
  });

  it('is deterministic for a fixed seed and diverges across seeds', () => {
    const run = (seed: number): number[] => {
      const flicker = createNeonFlicker(makeConfig({ seed }));
      flicker.addTarget('a');
      const levels: number[] = [];
      let elapsed = 0;
      while (elapsed < 30) {
        flicker.update(DT);
        elapsed += DT;
        levels.push(flicker.getLevel('a'));
      }
      return levels;
    };
    expect(run(2024)).toEqual(run(2024));
    expect(run(2025)).not.toEqual(run(2024));
  });

  it('reads unknown targets as steady at max intensity', () => {
    const flicker = createNeonFlicker(makeConfig());
    flicker.addTarget('a');
    expect(flicker.getLevel('ghost')).toBe(1.0);
    expect(flicker.getState('ghost')).toBe('steady');
  });

  it('ignores non-positive deltas', () => {
    const flicker = createNeonFlicker(makeConfig({ seed: 11 }));
    flicker.addTarget('a');
    flicker.update(0);
    flicker.update(-1);
    flicker.update(Number.NaN);
    expect(flicker.getState('a')).toBe('steady');
    expect(flicker.getLevel('a')).toBe(1.0);
  });
});
