import type { ClassifiedSample } from "./gaze";

/**
 * One slot of the readout: on the content, away from it, away because no face was in view, on a
 * neutral region, nothing to judge, or before tracking began.
 */
export type GazeSlot = "on" | "away" | "noface" | "neutral" | "unknown" | "none";

/** How far back the readout reaches, and how many slots it shows. */
export const TRAIL_SPAN_MS = 30_000;
export const TRAIL_SLOTS = 30;

/**
 * The last `spanMs` before `nowMs` in `slots` equal parts, oldest first. Each slot shows what most of
 * its samples were; a tie goes to away, then to on. An away slot is "noface" when most of its away
 * samples had no face in view. A slot with nothing judged is unknown, never away,
 * and a slot that ended before tracking began (`sinceMs`) is none.
 */
export function gazeTrail(samples: readonly ClassifiedSample[], nowMs: number, spanMs: number, slots: number, sinceMs = Number.NEGATIVE_INFINITY): GazeSlot[] {
  const size = spanMs / slots;
  const counts = Array.from({ length: slots }, () => ({ on: 0, away: 0, noFace: 0, neutral: 0 }));
  for (const sample of samples) {
    const age = nowMs - sample.tsMs;
    if (age < 0 || age >= spanMs) continue;
    const slot = counts[slots - 1 - Math.floor(age / size)];
    if (slot === undefined) continue;
    if (sample.neutral === true) slot.neutral += 1;
    else if (sample.inContent === true) slot.on += 1;
    else if (sample.inContent === false) {
      slot.away += 1;
      if (sample.noFace === true) slot.noFace += 1;
    }
  }
  return counts.map(({ on, away, noFace, neutral }, index) => {
    const endMs = nowMs - spanMs + (index + 1) * size;
    if (on + away + neutral === 0) return endMs <= sinceMs ? "none" : "unknown";
    if (away >= on && away >= neutral) return noFace * 2 > away ? "noface" : "away";
    return on >= neutral ? "on" : "neutral";
  });
}

export function sameTrail(a: readonly GazeSlot[] | null, b: readonly GazeSlot[] | null): boolean {
  if (a === null || b === null) return a === b;
  return a.length === b.length && a.every((slot, index) => slot === b[index]);
}
