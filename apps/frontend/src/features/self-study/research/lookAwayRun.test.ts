import { expect, it } from "vitest";

import type { Cue } from "./lookAwayScript";

import { cueAt, lookAwayView, nextRun, NOT_STARTED, shouldBeep } from "./lookAwayRun";

const READ: Cue = { id: "read", instruction: "Read", seconds: 3, expected: "on" };
const EYES: Cue = { id: "eyes", instruction: "Close your eyes", seconds: 2, expected: "off", beepAtEnd: true };
const SCRIPT = [READ, EYES];

it("finds the cue running at a moment, and nothing outside the test", () => {
  expect(cueAt(SCRIPT, 0)).toEqual({ cue: READ, intoCue: 0 });
  expect(cueAt(SCRIPT, 3.4)).toEqual({ cue: EYES, intoCue: 0 });
  expect(cueAt(SCRIPT, 5)).toBeNull();
  expect(cueAt(SCRIPT, -1)).toBeNull();
});

it("records a settled second only when one is due, and ends after the last cue has settled", () => {
  const early = nextRun(SCRIPT, [], 1, "on");
  expect(early.rows).toEqual([]);
  const first = nextRun(SCRIPT, [], 2, "on");
  expect(first.rows).toEqual([{ t: 0, cue: "read", expected: "on", intoCue: 0, slot: "on" }]);
  expect(first).toMatchObject({ cue: READ, secondsLeft: 1, done: false });
  expect(nextRun(SCRIPT, first.rows, 6.5, "away").done).toBe(true);
});

it("beeps only when a cue the learner could not see ends", () => {
  expect(shouldBeep(EYES, null)).toBe(true);
  expect(shouldBeep(READ, EYES)).toBe(false);
  expect(shouldBeep(EYES, EYES)).toBe(false);
});

it("shows the start, the setup, the running cue and the result", () => {
  const camera = { kind: "camera", consent: "granted", calibration: "valid" } as const;
  expect(lookAwayView({ phase: "idle", sensor: camera }, NOT_STARTED).kind).toBe("intro");
  expect(lookAwayView({ phase: "setup", sensor: camera }, NOT_STARTED).kind).toBe("setup");
  expect(lookAwayView({ phase: "active", sensor: camera }, { ...NOT_STARTED, cue: EYES, secondsLeft: 2 })).toEqual({
    kind: "running",
    instruction: "Close your eyes",
    secondsLeft: 2,
  });
  expect(lookAwayView({ phase: "active", sensor: camera }, { ...NOT_STARTED, done: true }).kind).toBe("done");
});
