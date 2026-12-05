import { describe, expect, it } from "vitest";

import {
  objectiveCount,
  objectiveLine,
  objectiveNumber,
  referenceAidsSummary,
  rubricLabels,
  stepJumpLabel,
} from "./wording";

describe("wording", () => {
  it("pluralises the objective count", () => {
    expect(objectiveCount(0)).toBe("0 objectives");
    expect(objectiveCount(1)).toBe("1 objective");
    expect(objectiveCount(2)).toBe("2 objectives");
  });

  it("numbers objectives from one", () => {
    expect(objectiveNumber(0)).toBe(1);
  });

  it("falls back to the objective id when it has no text", () => {
    expect(objectiveLine({ lesson_objective_id: "o1", objective_text: "Add" })).toBe("Add");
    expect(objectiveLine({ lesson_objective_id: "o1", objective_text: null })).toBe("o1");
  });

  it("prefers the display label of a criterion", () => {
    const rubric = [
      { criterion_id: "a", label: "A", display_label: "Alpha" },
      { criterion_id: "b", label: "B" },
    ] as Parameters<typeof rubricLabels>[0];
    expect(rubricLabels(rubric)).toEqual(["Alpha", "B"]);
  });

  it("summarises the reference aids", () => {
    expect(referenceAidsSummary(1, 1)).toBe("1 objective · 1 mastered section");
    expect(referenceAidsSummary(3, 0)).toBe("3 objectives · 0 mastered sections");
  });

  it("labels a jump link with its number and title or a default", () => {
    expect(stepJumpLabel(0, "Intro")).toBe("1. Intro");
    expect(stepJumpLabel(1, null)).toBe("2. Section 2");
  });
});
