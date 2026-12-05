import type { GazeSlot, SessionState } from "@calm/attention";

import type { Cue, SecondRow } from "./lookAwayScript";

/**
 * The readout's newest slot is still filling, so each second is read from the one before it:
 * the slot that ended about 1.5 s ago, attributed to the cue running at that moment.
 */
const SETTLED_LAG_S = 1.5;

/** Where the test stands: the cue on screen, its seconds left, the seconds recorded, and whether it is over. */
export type LookAwayRun = {
  cue: Cue | null;
  done: boolean;
  rows: readonly SecondRow[];
  secondsLeft: number;
};

export const NOT_STARTED: LookAwayRun = { cue: null, done: false, rows: [], secondsLeft: 0 };

function scriptSeconds(script: readonly Cue[]): number {
  return script.reduce((sum, cue) => sum + cue.seconds, 0);
}

/** The cue running `t` seconds into the test, and how far into it; null before the start or after the end. */
export function cueAt(script: readonly Cue[], t: number): null | { cue: Cue; intoCue: number } {
  const starts = script.map((_, index) => scriptSeconds(script.slice(0, index)));
  const index = script.findIndex((cue, at) => t >= starts[at] && t < starts[at] + cue.seconds);
  if (t < 0 || index < 0) {
    return null;
  }
  return { cue: script[index], intoCue: Math.floor(t - starts[index]) };
}

/** The test one tick later: the next settled second recorded, if it is due and the readout has one. */
export function nextRun(
  script: readonly Cue[],
  rows: readonly SecondRow[],
  t: number,
  slot: GazeSlot | undefined,
): LookAwayRun {
  const settledAt = t - SETTLED_LAG_S;
  const settled = cueAt(script, settledAt);
  const due = settled !== null && slot !== undefined && settledAt >= rows.length;
  const next = due
    ? [...rows, { t: rows.length, cue: settled.cue.id, expected: settled.cue.expected, intoCue: settled.intoCue, slot }]
    : rows;
  const now = cueAt(script, t);
  return {
    cue: now?.cue ?? null,
    done: settledAt >= scriptSeconds(script),
    rows: next,
    secondsLeft: now === null ? 0 : now.cue.seconds - now.intoCue,
  };
}

/** A cue the learner could not see the screen for has just ended, so a sound should say so. */
export function shouldBeep(previous: Cue | null, current: Cue | null): boolean {
  return previous !== null && previous !== current && previous.beepAtEnd === true;
}

/** What the test page shows: the start, setting up the camera, a cue running, or the result. */
export type LookAwayView =
  | { instruction: string; kind: "running"; secondsLeft: number }
  | { kind: "done" }
  | { kind: "intro" }
  | { kind: "setup" };

export function lookAwayView(state: Pick<SessionState, "phase" | "sensor">, run: LookAwayRun): LookAwayView {
  if (run.done) {
    return { kind: "done" };
  }
  if (state.phase === "idle") {
    return { kind: "intro" };
  }
  if (state.phase === "active" && state.sensor.kind === "camera") {
    return { kind: "running", instruction: run.cue?.instruction ?? "Read the passage", secondsLeft: run.secondsLeft };
  }
  return { kind: "setup" };
}
