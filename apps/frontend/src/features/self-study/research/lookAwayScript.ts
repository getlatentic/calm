import type { GazeSlot } from "@calm/attention";

/** What the learner is asked to do for one stretch of the test, and what the readout should say. */
export type Cue = {
  /** The learner cannot see the screen during this cue, so a sound marks its end. */
  beepAtEnd?: boolean;
  /** "on" when the eyes should be on the passage; "off" for every kind of looking away. */
  expected: "off" | "on";
  id: string;
  /** Shown large on screen while the cue runs. */
  instruction: string;
  seconds: number;
};

/** About three minutes: reading between each kind of looking away, so every change is measured. */
export const LOOK_AWAY_SCRIPT: readonly Cue[] = [
  { id: "read-1", instruction: "Read the passage", seconds: 30, expected: "on" },
  { id: "phone", instruction: "Look down at your phone or desk", seconds: 15, expected: "off", beepAtEnd: true },
  { id: "read-2", instruction: "Read the passage", seconds: 20, expected: "on" },
  { id: "edge", instruction: "Look at the left edge of your screen, not the passage", seconds: 15, expected: "off" },
  { id: "read-3", instruction: "Read the passage", seconds: 20, expected: "on" },
  { id: "head", instruction: "Turn your head to one side", seconds: 10, expected: "off", beepAtEnd: true },
  { id: "read-4", instruction: "Read the passage", seconds: 15, expected: "on" },
  { id: "eyes", instruction: "Close your eyes", seconds: 8, expected: "off", beepAtEnd: true },
  { id: "read-5", instruction: "Read the passage", seconds: 15, expected: "on" },
  { id: "leave", instruction: "Step out of view of the camera", seconds: 15, expected: "off", beepAtEnd: true },
  { id: "read-6", instruction: "Read the passage", seconds: 20, expected: "on" },
];

/** One second of the test: which cue was running, and what the readout said about that second. */
export type SecondRow = {
  cue: string;
  expected: Cue["expected"];
  /** Seconds since this cue started. */
  intoCue: number;
  slot: GazeSlot;
  /** Seconds since the test started. */
  t: number;
};

/** The readout as on or off; time it could not judge is kept apart rather than counted either way. */
function verdictOf(slot: GazeSlot): "off" | "on" | "unjudged" {
  if (slot === "on") {
    return "on";
  }
  if (slot === "away" || slot === "noface") {
    return "off";
  }
  return "unjudged";
}

/** How one cue went: how many seconds were read right, wrong, or not at all, and how fast a look-away was caught. */
export type CueResult = {
  /** Seconds from the start of a look-away cue to the first second read as off; null if never. */
  caughtAfter: null | number;
  correct: number;
  cue: string;
  expected: Cue["expected"];
  instruction: string;
  seconds: number;
  slots: Partial<Record<GazeSlot, number>>;
  unjudged: number;
  wrong: number;
};

export function scoreCue(cue: Cue, rows: readonly SecondRow[]): CueResult {
  const mine = rows.filter((row) => row.cue === cue.id);
  const verdicts = mine.map((row) => verdictOf(row.slot));
  const slots = mine.reduce<Partial<Record<GazeSlot, number>>>(
    (counts, row) => ({ ...counts, [row.slot]: (counts[row.slot] ?? 0) + 1 }),
    {},
  );
  const firstOff = mine.find((row) => verdictOf(row.slot) === "off");
  return {
    cue: cue.id,
    expected: cue.expected,
    instruction: cue.instruction,
    seconds: mine.length,
    correct: verdicts.filter((verdict) => verdict === cue.expected).length,
    wrong: verdicts.filter((verdict) => verdict !== "unjudged" && verdict !== cue.expected).length,
    unjudged: verdicts.filter((verdict) => verdict === "unjudged").length,
    caughtAfter: cue.expected === "off" ? (firstOff?.intoCue ?? null) : null,
    slots,
  };
}

/** The whole test: per-cue results, and the share of judged seconds read right overall. */
export function scoreRecording(script: readonly Cue[], rows: readonly SecondRow[]) {
  const cues = script.map((cue) => scoreCue(cue, rows));
  const judged = cues.reduce((sum, cue) => sum + cue.correct + cue.wrong, 0);
  const correct = cues.reduce((sum, cue) => sum + cue.correct, 0);
  const seconds = cues.reduce((sum, cue) => sum + cue.seconds, 0);
  return {
    cues,
    /** Share of seconds the readout could judge at all. */
    judgedShare: seconds === 0 ? 0 : judged / seconds,
    /** Share of judged seconds read right. */
    accuracy: judged === 0 ? 0 : correct / judged,
  };
}

/** How long a look-away took to catch, as the results table says it. */
export function caughtLabel(cue: CueResult): string {
  if (cue.expected === "on") {
    return "";
  }
  return cue.caughtAfter === null ? "never" : `${cue.caughtAfter} s`;
}
