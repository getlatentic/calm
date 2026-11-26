import { TRAIL_SPAN_MS, type GazeSlot } from "@calm/attention";

/** One stretch of the trail where gaze stayed in the same kind of place. */
export interface GazeRun {
  slot: GazeSlot;
  seconds: number;
}

const SECONDS_PER_TRAIL = TRAIL_SPAN_MS / 1000;

/** The trail as runs of the same slot, oldest first, each with how long it lasted. */
export function gazeRuns(trail: readonly GazeSlot[]): GazeRun[] {
  const perSlot = SECONDS_PER_TRAIL / Math.max(trail.length, 1);
  const runs: GazeRun[] = [];
  for (const slot of trail) {
    const last = runs.at(-1);
    if (last?.slot === slot) last.seconds += perSlot;
    else runs.push({ slot, seconds: perSlot });
  }
  return runs;
}

/**
 * The last half-minute in one plain sentence. Time on the chat is not counted either way, and when
 * too little of the window could be judged the sentence says so rather than guess.
 */
export function gazeSentence(trail: readonly GazeSlot[]): string {
  const on = trail.filter((slot) => slot === "on").length;
  const away = trail.filter((slot) => slot === "away").length;
  const span = Math.round(SECONDS_PER_TRAIL);
  if (on + away < trail.length / 3) return `Not enough to tell for the last ${span} seconds.`;
  if (away === 0) return `On your note for the last ${span} seconds.`;
  if (away >= on) return `Mostly looking away for the last ${span} seconds.`;
  return `Mostly on your note for the last ${span} seconds.`;
}
