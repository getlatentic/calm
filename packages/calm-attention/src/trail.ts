import type { ClassifiedSample } from "./gaze";

/**
 * One slot of the readout: on the content, away from it, away because no face was in view, on a
 * neutral region, nothing to judge, or before tracking began.
 */
export type GazeSlot = "away" | "neutral" | "noface" | "none" | "on" | "unknown";

/** How far back the readout reaches, and how many slots it shows. */
export const TRAIL_SPAN_MS = 30_000;
export const TRAIL_SLOTS = 30;

type SlotCount = { away: number; neutral: number; noFace: number; on: number };

/** The window `gazeTrail` reads: its end, its length, how many slots it has, and when tracking began. */
export type TrailWindow = {
  nowMs: number;
  sinceMs?: number;
  slots: number;
  spanMs: number;
};

function countedKeys(sample: ClassifiedSample): (keyof SlotCount)[] {
  if (sample.neutral === true) {
    return ["neutral"];
  }
  if (sample.inContent === true) {
    return ["on"];
  }
  if (sample.inContent === false) {
    return sample.noFace === true ? ["away", "noFace"] : ["away"];
  }
  return [];
}

function slotFor({ on, away, noFace, neutral }: SlotCount, endMs: number, sinceMs: number): GazeSlot {
  if (on + away + neutral === 0) {
    return endMs <= sinceMs ? "none" : "unknown";
  }
  if (away >= on && away >= neutral) {
    return noFace * 2 > away ? "noface" : "away";
  }
  return on >= neutral ? "on" : "neutral";
}

/**
 * The last `spanMs` before `nowMs` in `slots` equal parts, oldest first. Each slot shows what most of
 * its samples were; a tie goes to away, then to on. An away slot is "noface" when most of its away
 * samples had no face in view. A slot with nothing judged is unknown, never away,
 * and a slot that ended before tracking began (`sinceMs`) is none.
 */
export function gazeTrail(
  samples: readonly ClassifiedSample[],
  { nowMs, spanMs, slots, sinceMs = Number.NEGATIVE_INFINITY }: TrailWindow,
): GazeSlot[] {
  const size = spanMs / slots;
  const counts: SlotCount[] = Array.from({ length: slots }, () => ({ on: 0, away: 0, noFace: 0, neutral: 0 }));
  samples.forEach((sample) => {
    const age = nowMs - sample.tsMs;
    const slot = age < 0 || age >= spanMs ? undefined : counts[slots - 1 - Math.floor(age / size)];
    if (slot !== undefined) {
      countedKeys(sample).forEach((key) => {
        slot[key] += 1;
      });
    }
  });
  return counts.map((slot, index) => slotFor(slot, nowMs - spanMs + (index + 1) * size, sinceMs));
}

export function sameTrail(a: null | readonly GazeSlot[], b: null | readonly GazeSlot[]): boolean {
  if (a === null || b === null) {
    return a === b;
  }
  return a.length === b.length && a.every((slot, index) => slot === b[index]);
}
