import type { GazeSlot } from "@calm/attention";
import { expect, it } from "vitest";

import { gazeRuns, gazeSentence } from "./gazeSummary";

const trail = (...parts: [GazeSlot, number][]): GazeSlot[] => parts.flatMap(([slot, n]) => Array<GazeSlot>(n).fill(slot));

it("says on the note, mostly on, or mostly away, from the judged part of the window", () => {
  expect(gazeSentence(trail(["on", 30]))).toBe("On your note for the last 30 seconds.");
  expect(gazeSentence(trail(["on", 20], ["away", 10]))).toBe("Mostly on your note for the last 30 seconds.");
  expect(gazeSentence(trail(["on", 8], ["away", 12], ["neutral", 10]))).toBe("Mostly looking away for the last 30 seconds.");
});

it("does not guess when too little of the window could be judged", () => {
  expect(gazeSentence(trail(["unknown", 15], ["neutral", 10], ["on", 5]))).toBe("Not enough to tell for the last 30 seconds.");
});

it("groups the trail into runs with how long each lasted", () => {
  expect(gazeRuns(trail(["on", 12], ["away", 3], ["on", 15]))).toEqual([
    { slot: "on", seconds: 12 },
    { slot: "away", seconds: 3 },
    { slot: "on", seconds: 15 },
  ]);
});
