/**
 * Electrical neon flicker controller: a per-target state machine
 * (steady / sputter / dropout) that replaces smooth sine flicker with
 * irregular, Poisson-spaced anomalies. Three-free and built for a
 * fixed elapsed-delta drive with zero per-frame allocation: all state is
 * pre-allocated at `addTarget` time and every random value comes from one
 * seeded mulberry32 PRNG, so `update` is pure scalar math.
 *
 * - steady: level pinned at `maxIntensity`; the next anomaly is scheduled
 *   with an exponential inter-arrival time (`-ln(1-r)/flickerFrequency`),
 *   so spacing is irregular rather than periodic.
 * - sputter: level is a step function — snapped at burst boundaries every
 *   ~20-60 ms to a low-biased random value in `[minIntensity, maxIntensity]`
 *   (occasionally straight back to peak) and held between bursts.
 * - dropout: a random residual glow constant in `[dropoutMin, dropoutMax]`
 *   held for `[dropoutMinMs, dropoutMaxMs]`.
 *
 * Transitions (weighted): steady -> 60% sputter / 40% dropout;
 * sputter -> 70% steady / 30% dropout; dropout -> 85% steady / 15% sputter
 * (re-strike). When disabled, no transitions run and levels pin at peak.
 */

export type FlickerState = 'steady' | 'sputter' | 'dropout';

export interface NeonFlickerConfig {
  /** Master switch; when false, all levels pin at `maxIntensity`. */
  enabled: boolean;
  /** Anomalies per second in steady state (Poisson-style spacing). */
  flickerFrequency: number;
  /** Sputter floor (default 0.2). */
  minIntensity?: number;
  /** Peak level (default 1.0). */
  maxIntensity?: number;
  /** Residual glow floor in dropout (default 0.05). */
  dropoutMin?: number;
  /** Residual glow ceiling in dropout (default 0.15). */
  dropoutMax?: number;
  /** Minimum sputter duration in ms (default 150). */
  sputterMinMs?: number;
  /** Maximum sputter duration in ms (default 400). */
  sputterMaxMs?: number;
  /** Minimum dropout duration in ms (default 500). */
  dropoutMinMs?: number;
  /** Maximum dropout duration in ms (default 1500). */
  dropoutMaxMs?: number;
  /** Deterministic PRNG seed (tests); default from `performance.now()`. */
  seed?: number;
}

export interface NeonFlicker {
  /** Register a target by name. Init-time only. */
  addTarget(name: string): void;
  /** Advance all targets by `dt` seconds; allocates nothing. */
  update(dt: number): void;
  /** Current level of one target; unknown names read as steady/peak. */
  getLevel(name: string): number;
  /** Current state of one target; unknown names read as `'steady'`. */
  getState(name: string): FlickerState;
  /** Mean of all target levels (halo/light/wall-glow driver). */
  getAggregateLevel(): number;
  setEnabled(enabled: boolean): void;
}

const DEFAULT_MIN_INTENSITY = 0.2;
const DEFAULT_MAX_INTENSITY = 1.0;
const DEFAULT_DROPOUT_MIN = 0.05;
const DEFAULT_DROPOUT_MAX = 0.15;
const DEFAULT_SPUTTER_MIN_MS = 150;
const DEFAULT_SPUTTER_MAX_MS = 400;
const DEFAULT_DROPOUT_MIN_MS = 500;
const DEFAULT_DROPOUT_MAX_MS = 1500;

// Weighted transitions between states.
const P_STEADY_TO_SPUTTER = 0.6; // steady -> sputter, else dropout
const P_SPUTTER_TO_STEADY = 0.7; // sputter -> steady, else dropout
const P_DROPOUT_TO_STEADY = 0.85; // dropout -> steady, else sputter re-strike

// Sputter burst cadence and level bias.
const BURST_MIN_MS = 20;
const BURST_MAX_MS = 60;
const P_BURST_SNAP_TO_PEAK = 0.12; // occasional burst snaps straight to peak

/** mulberry32: small, fast, seedable PRNG. Values in [0, 1). */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return (): number => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface TargetRecord {
  name: string;
  state: FlickerState;
  level: number;
  /** Seconds remaining in the current state. */
  timer: number;
  /** Seconds until the next sputter level snap. */
  burstTimer: number;
}

export function createNeonFlicker(config: NeonFlickerConfig): NeonFlicker {
  const minIntensity = config.minIntensity ?? DEFAULT_MIN_INTENSITY;
  const maxIntensity = config.maxIntensity ?? DEFAULT_MAX_INTENSITY;
  const dropoutMin = config.dropoutMin ?? DEFAULT_DROPOUT_MIN;
  const dropoutMax = config.dropoutMax ?? DEFAULT_DROPOUT_MAX;
  const sputterMinMs = config.sputterMinMs ?? DEFAULT_SPUTTER_MIN_MS;
  const sputterMaxMs = config.sputterMaxMs ?? DEFAULT_SPUTTER_MAX_MS;
  const dropoutMinMs = config.dropoutMinMs ?? DEFAULT_DROPOUT_MIN_MS;
  const dropoutMaxMs = config.dropoutMaxMs ?? DEFAULT_DROPOUT_MAX_MS;
  const frequency = config.flickerFrequency;

  const random = mulberry32(config.seed ?? Math.floor(performance.now() * 1000));
  let enabled = config.enabled;

  const records: TargetRecord[] = [];

  const enterSteady = (rec: TargetRecord): void => {
    rec.state = 'steady';
    rec.level = maxIntensity;
    // Exponential inter-arrival: irregular spacing, never periodic.
    rec.timer = -Math.log(1 - random()) / frequency;
  };

  const snapSputterLevel = (rec: TargetRecord): void => {
    const r = random();
    rec.level =
      r < P_BURST_SNAP_TO_PEAK
        ? maxIntensity
        : minIntensity + (maxIntensity - minIntensity) * r * r;
  };

  const enterSputter = (rec: TargetRecord): void => {
    rec.state = 'sputter';
    rec.timer = (sputterMinMs + random() * (sputterMaxMs - sputterMinMs)) / 1000;
    rec.burstTimer = (BURST_MIN_MS + random() * (BURST_MAX_MS - BURST_MIN_MS)) / 1000;
    snapSputterLevel(rec);
  };

  const enterDropout = (rec: TargetRecord): void => {
    rec.state = 'dropout';
    rec.timer = (dropoutMinMs + random() * (dropoutMaxMs - dropoutMinMs)) / 1000;
    rec.level = dropoutMin + random() * (dropoutMax - dropoutMin);
  };

  const advance = (rec: TargetRecord, dt: number): void => {
    if (rec.state === 'steady') {
      rec.timer -= dt;
      if (rec.timer <= 0) {
        if (random() < P_STEADY_TO_SPUTTER) {
          enterSputter(rec);
        } else {
          enterDropout(rec);
        }
      }
      return;
    }
    if (rec.state === 'sputter') {
      rec.timer -= dt;
      rec.burstTimer -= dt;
      if (rec.timer > 0 && rec.burstTimer <= 0) {
        snapSputterLevel(rec);
        rec.burstTimer = (BURST_MIN_MS + random() * (BURST_MAX_MS - BURST_MIN_MS)) / 1000;
      }
      if (rec.timer <= 0) {
        if (random() < P_SPUTTER_TO_STEADY) {
          enterSteady(rec);
        } else {
          enterDropout(rec);
        }
      }
      return;
    }
    rec.timer -= dt;
    if (rec.timer <= 0) {
      if (random() < P_DROPOUT_TO_STEADY) {
        enterSteady(rec);
      } else {
        enterSputter(rec);
      }
    }
  };

  return {
    addTarget(name: string): void {
      const rec: TargetRecord = {
        name,
        state: 'steady',
        level: maxIntensity,
        timer: 0,
        burstTimer: 0,
      };
      enterSteady(rec);
      records.push(rec);
    },
    update(dt: number): void {
      if (!enabled || !(dt > 0)) return;
      for (let i = 0; i < records.length; i++) {
        advance(records[i], dt);
      }
    },
    getLevel(name: string): number {
      for (let i = 0; i < records.length; i++) {
        if (records[i].name === name) return records[i].level;
      }
      return maxIntensity;
    },
    getState(name: string): FlickerState {
      for (let i = 0; i < records.length; i++) {
        if (records[i].name === name) return records[i].state;
      }
      return 'steady';
    },
    getAggregateLevel(): number {
      if (records.length === 0) return maxIntensity;
      let sum = 0;
      for (let i = 0; i < records.length; i++) sum += records[i].level;
      return sum / records.length;
    },
    setEnabled(next: boolean): void {
      enabled = next;
      if (!next) {
        for (let i = 0; i < records.length; i++) {
          records[i].state = 'steady';
          records[i].level = maxIntensity;
        }
        return;
      }
      for (let i = 0; i < records.length; i++) {
        enterSteady(records[i]);
      }
    },
  };
}
