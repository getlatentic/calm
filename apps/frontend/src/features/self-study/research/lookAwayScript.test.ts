import type { GazeSlot } from "@calm/attention";

import { expect, it } from "vitest";

import { type Cue, scoreCue, scoreRecording, type SecondRow } from "./lookAwayScript";

const read: Cue = { id: "read", instruction: "Read", seconds: 4, expected: "on" };
const phone: Cue = { id: "phone", instruction: "Phone", seconds: 4, expected: "off" };

const rows = (cue: Cue, slots: GazeSlot[], start = 0): SecondRow[] =>
  slots.map((slot, index) => ({ t: start + index, cue: cue.id, expected: cue.expected, intoCue: index, slot }));

it("counts seconds read right, wrong and not at all, and when a look-away was caught", () => {
  const result = scoreCue(phone, rows(phone, ["on", "unknown", "away", "noface"]));
  expect(result).toMatchObject({ seconds: 4, correct: 2, wrong: 1, unjudged: 1, caughtAfter: 2 });
});

it("scores reading as on, and leaves chat or blank seconds out of accuracy", () => {
  const result = scoreCue(read, rows(read, ["on", "on", "neutral", "away"]));
  expect(result).toMatchObject({ correct: 2, wrong: 1, unjudged: 1, caughtAfter: null });
});

it("gives the share of seconds judged and the accuracy over them", () => {
  const all = [...rows(read, ["on", "on", "on", "unknown"]), ...rows(phone, ["away", "away", "on", "unknown"], 4)];
  const score = scoreRecording([read, phone], all);
  expect(score.judgedShare).toBeCloseTo(6 / 8);
  expect(score.accuracy).toBeCloseTo(5 / 6);
});
