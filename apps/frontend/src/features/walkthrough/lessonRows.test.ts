import { describe, expect, it } from "vitest";

import type { LessonDesign } from "./studyData";

import { lessonRows } from "./lessonRows";

const lesson = (over: Partial<LessonDesign>): LessonDesign =>
  ({
    experiment_id: "e1",
    objectives: 3,
    class_notes: 8,
    part_1_sets: 2,
    learners: 0,
    part_2_sets: 0,
    ...over,
  });

describe("lessonRows", () => {
  it("shows a dash where a lesson has no learners or Part 2 forms", () => {
    const [row] = lessonRows([lesson({})], new Map([["e1", "Fractions"]]));
    expect(row).toMatchObject({ topic: "Fractions", learners: "—", part2Sets: "—" });
  });

  it("shows the counts when there are learners", () => {
    const [row] = lessonRows([lesson({ learners: 4, part_2_sets: 5 })], new Map());
    expect(row).toMatchObject({ learners: 4, part2Sets: 5 });
  });
});
