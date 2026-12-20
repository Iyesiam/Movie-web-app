// Automatic subtitle timing. MovieNest listens to the tab while the video plays
// (with permission), notes how "talky" each tenth of a second sounds, and slides
// the subtitle file along that until its lines sit on the voices. The same check
// tells which of several files fits the video best.
//
// Pure functions only: the listening is in useAutoSync.

import type { Cue } from "./subtitles";

/** One measurement of the tab's sound at a moment of the video. */
export type Frame = {
  /** the video's second */
  t: number;
  /** loudness of the voice band (300–3400 Hz), dB */
  voice: number;
  /** loudness of everything else heard (60–300 Hz and 3.4–8 kHz), dB */
  rest: number;
};

export const STEP = 0.1;
/** How far off a file may be, either way. */
export const RANGE = 120;
/** Film speed differences between releases (25 fps PAL against 23.976 fps). */
export const SCALES = [1, 25 / 23.976, 23.976 / 25];
/** Seconds of listening before another speed is tried, and how much better it must fit. */
export const SCALE_AFTER = 240;
export const SCALE_EDGE = 0.05;

/**
 * How much each tenth of a second sounds like talking, from 0 up: the voice band
 * standing out from the rest, and changing quickly (syllables), which music and
 * steady noise don't.
 */
export function speechSeries(frames: Frame[], step = STEP): { from: number; values: Float64Array; heard: Uint8Array } {
  const usable = frames.filter((f) => Number.isFinite(f.t) && f.t >= 0 && Number.isFinite(f.voice) && Number.isFinite(f.rest));
  if (usable.length === 0) return { from: 0, values: new Float64Array(0), heard: new Uint8Array(0) };
  let lo = Infinity;
  let hi = -Infinity;
  for (const f of usable) {
    lo = Math.min(lo, f.t);
    hi = Math.max(hi, f.t);
  }
  const from = Math.floor(lo / step);
  const n = Math.floor(hi / step) - from + 1;
  const voice = new Float64Array(n);
  const rest = new Float64Array(n);
  const count = new Uint16Array(n);
  for (const f of usable) {
    const i = Math.floor(f.t / step) - from;
    voice[i] += f.voice;
    rest[i] += f.rest;
    count[i]++;
  }
  const heard = new Uint8Array(n);
  const v = new Float64Array(n);
  const r = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    if (!count[i]) continue;
    heard[i] = 1;
    v[i] = voice[i] / count[i];
    r[i] = rest[i] / count[i];
  }
  // quiet floor: the voice band's 20th percentile over what was heard
  const levels = [...v].filter((_, i) => heard[i]).sort((a, b) => a - b);
  const floor = levels[Math.floor(levels.length * 0.2)] ?? -100;
  const values = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    if (!heard[i]) continue;
    const above = Math.max(0, v[i] - floor);
    const standsOut = Math.max(0, v[i] - r[i]);
    // syllables: the voice band moving against its neighbours (a fifth of a second either side)
    let change = 0;
    let k = 0;
    for (let j = Math.max(0, i - 2); j <= Math.min(n - 1, i + 2); j++) {
      if (j === i || !heard[j]) continue;
      change += Math.abs(v[i] - v[j]);
      k++;
    }
    values[i] = above * 0.5 + standsOut * 0.3 + (k ? change / k : 0);
  }
  return { from, values, heard };
}

export type Fit = {
  /** seconds to add to the file's times (MovieNest's "offset") */
  offset: number;
  /** speed factor applied to the file's times */
  scale: number;
  /** correlation of the lines with the talking at that offset (-1…1) */
  score: number;
  /** how far the best offset stands above the best one at least two seconds away (score units) */
  margin: number;
  /** seconds of listening the fit is based on */
  heard: number;
};

/**
 * The offset (and speed) that lines the file's cues up best with the talking.
 * A cue shows at video time = cue time × scale + offset.
 */
export function bestFit(series: ReturnType<typeof speechSeries>, cues: Cue[], range = RANGE, step = STEP, scales = SCALES): Fit | null {
  const { from, values, heard } = series;
  const idx: number[] = [];
  for (let i = 0; i < values.length; i++) if (heard[i]) idx.push(i);
  if (idx.length < 300 || cues.length < 10) return null;
  // the talking, centred (Pearson against a 0/1 "a line is showing" mask)
  let mean = 0;
  for (const i of idx) mean += values[i]!;
  mean /= idx.length;
  let sd = 0;
  for (const i of idx) sd += (values[i]! - mean) ** 2;
  sd = Math.sqrt(sd / idx.length);
  if (sd === 0) return null;
  const x = idx.map((i) => (values[i]! - mean) / sd);
  const times = idx.map((i) => (i + from + 0.5) * step);

  const shifts = Math.round(range / step);
  // a speed difference only shows over minutes: short listening would fit it by chance
  const speeds = idx.length * step >= SCALE_AFTER ? scales : scales.filter((v) => v === 1);
  let best: Fit | null = null;
  for (const scale of speeds) {
    // "showing" over the cue file's own timeline, on the same grid
    const last = Math.max(...cues.map((c) => c.end)) * scale + range + 1;
    const len = Math.ceil(last / step) + 1;
    const mask = new Uint8Array(len);
    for (const c of cues) {
      const a = Math.max(0, Math.floor((c.start * scale) / step));
      const b = Math.min(len - 1, Math.ceil((c.end * scale) / step));
      for (let j = a; j < b; j++) mask[j] = 1;
    }
    const scores = new Float64Array(2 * shifts + 1);
    for (let s = -shifts; s <= shifts; s++) {
      const off = s * step;
      let sum = 0;
      let on = 0;
      let n = 0;
      // every moment heard counts: before the file's first line or after its last, no line shows
      for (let k = 0; k < x.length; k++) {
        const j = Math.floor((times[k]! - off) / step);
        n++;
        if (j >= 0 && j < len && mask[j]) {
          on++;
          sum += x[k]!;
        }
      }
      // Pearson of x (mean 0, sd 1 over all heard) with the 0/1 mask
      const p = n ? on / n : 0;
      scores[s + shifts] = p > 0.05 && p < 0.95 ? sum / n / Math.sqrt(p * (1 - p)) : -1;
    }
    let top = 0;
    for (let i = 1; i < scores.length; i++) if (scores[i]! > scores[top]!) top = i;
    const away = Math.round(2 / step);
    let second = -1;
    for (let i = 0; i < scores.length; i++) if (Math.abs(i - top) > away && scores[i]! > second) second = scores[i]!;
    const fit: Fit = { offset: Math.round((top - shifts) * step * 10) / 10, scale, score: scores[top]!, margin: scores[top]! - second, heard: idx.length * step };
    // another speed has to clearly beat the normal one
    if (!best || fit.score > best.score + (scale === 1 ? 0 : SCALE_EDGE)) best = fit;
  }
  return best;
}

/** Whether a fit is clear enough to move the subtitles by itself. */
export function trustworthy(fit: Fit | null): fit is Fit {
  return Boolean(fit && fit.heard >= 60 && fit.score >= 0.2 && fit.margin >= 0.08);
}

/** Two clear fits in a row that agree (within a third of a second, same speed): safe to apply. */
export function settled(before: Fit | null, now: Fit | null): now is Fit {
  return trustworthy(before) && trustworthy(now) && before.scale === now.scale && Math.abs(before.offset - now.offset) <= 0.35;
}

/** The cues moved to a speed (the offset stays separate, as MovieNest's timing). */
export function scaled(cues: Cue[], scale: number): Cue[] {
  if (scale === 1) return cues;
  return cues.map((c) => ({ ...c, start: c.start * scale, end: c.end * scale }));
}
