import type { ClassifiedSample } from "./gaze";

/** One slot of the readout: gaze on the content, away from it, or nothing that could be compared. */
export type GazeSlot = "on" | "away" | "unknown";

/** How far back the readout reaches, and how many slots it shows. */
export const TRAIL_SPAN_MS = 30_000;
export const TRAIL_SLOTS = 30;

/**
 * The last `spanMs` before `nowMs` in `slots` equal parts, oldest first. A slot is away only when
 * most of its comparable samples fell outside the content; a slot with none is unknown, never away.
 */
export function gazeTrail(samples: readonly ClassifiedSample[], nowMs: number, spanMs: number, slots: number): GazeSlot[] {
  const size = spanMs / slots;
  const on = new Array<number>(slots).fill(0);
  const away = new Array<number>(slots).fill(0);
  for (const sample of samples) {
    if (!sample.valid || sample.inContent === null) continue;
    const age = nowMs - sample.tsMs;
    if (age < 0 || age >= spanMs) continue;
    const slot = slots - 1 - Math.floor(age / size);
    if (sample.inContent) on[slot] = (on[slot] ?? 0) + 1;
    else away[slot] = (away[slot] ?? 0) + 1;
  }
  return on.map((onCount, slot) => {
    const awayCount = away[slot] ?? 0;
    if (onCount + awayCount === 0) return "unknown";
    return awayCount > onCount ? "away" : "on";
  });
}

export function sameTrail(a: readonly GazeSlot[] | null, b: readonly GazeSlot[] | null): boolean {
  if (a === null || b === null) return a === b;
  return a.length === b.length && a.every((slot, index) => slot === b[index]);
}
