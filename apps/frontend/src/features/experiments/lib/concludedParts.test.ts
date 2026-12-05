import { describe, expect, it } from "vitest";

import type { ConcludedRecord } from "./concludedRecord";

import { concludedParts } from "./concludedParts";

const record: ConcludedRecord = { classNotes: 3, learnerNotes: 4, learners: 2, conditions: ["C0", "C1"], draws: 2 };
const tally = { scores: 9, judgements: 5 };

describe("concludedParts", () => {
  it("pairs each part's notes with the ratings they received", () => {
    const parts = concludedParts(record, tally);
    expect(parts.classNotes.ratings).toEqual({ value: 9, unit: "scores" });
    expect(parts.learnerNotes.ratings).toEqual({ value: 5, unit: "comparisons" });
    expect(parts.classNotes.showResults).toBe(true);
  });

  it("mentions draws only when there is more than one", () => {
    expect(concludedParts(record, tally).classNotes.detail).toBe("C0, C1 × 2 draws");
    expect(concludedParts({ ...record, draws: 1 }, tally).classNotes.detail).toBe("C0, C1");
  });

  it("has no ratings or results link before a tally exists", () => {
    const parts = concludedParts(record, undefined);
    expect(parts.classNotes.ratings).toBeNull();
    expect(parts.learnerNotes.ratings).toBeNull();
    expect(parts.learnerNotes.showResults).toBe(false);
  });

  it("says the study's Part 2 is absent when no learner has a note", () => {
    const parts = concludedParts({ ...record, learners: 0 }, tally);
    expect(parts.learnerNotes.hasLearners).toBe(false);
    expect(parts.learnerNotes.ratings).toBeNull();
    expect(parts.learnerNotes.detail).toBe("Not in the study's Part 2");
  });
});
