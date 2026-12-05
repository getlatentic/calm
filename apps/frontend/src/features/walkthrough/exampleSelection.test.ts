import { describe, expect, it } from "vitest";

import { pickDraw, pickLearner, pickLesson, planVersionIds, sortLessons } from "./exampleSelection";

const lessons = [
  { experiment_code: "B", plan_version_id: "pb" },
  { experiment_code: "A", plan_version_id: null },
  { experiment_code: "C", plan_version_id: "pc" },
];

describe("example selection", () => {
  it("sorts lessons by code and lists their plan versions", () => {
    const sorted = sortLessons(lessons);
    expect(sorted.map((l) => l.experiment_code)).toEqual(["A", "B", "C"]);
    expect(planVersionIds(sorted)).toEqual(["pb", "pc"]);
  });

  it("prefers the chosen lesson, then one rated in Part 2, then the first", () => {
    const sorted = sortLessons(lessons);
    const tallies = [{ plan_version_id: "pc", judgements: 2 }];
    expect(pickLesson(sorted, "B", tallies)?.experiment_code).toBe("B");
    expect(pickLesson(sorted, null, tallies)?.experiment_code).toBe("C");
    expect(pickLesson(sorted, null, [])?.experiment_code).toBe("A");
  });

  it("falls back to the first learner and draw", () => {
    expect(pickLearner([{ learner_id: "x" }, { learner_id: "y" }], "y")?.learner_id).toBe("y");
    expect(pickLearner([{ learner_id: "x" }], "z")?.learner_id).toBe("x");
    expect(pickDraw([2, 3], 3)).toBe(3);
    expect(pickDraw([2, 3], 1)).toBe(2);
    expect(pickDraw([], 1)).toBe(1);
  });
});
