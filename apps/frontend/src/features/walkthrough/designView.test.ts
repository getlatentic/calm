import { describe, expect, it } from "vitest";

import type { InvestigationDetail } from "@/features/experiments/lib/experiments";

import type { LessonDesign } from "./studyData";

import { resolveDesignView } from "./designView";

const lesson = (id: string, over: Partial<LessonDesign> = {}): LessonDesign => ({
  experiment_id: id,
  objectives: 3,
  class_notes: 8,
  part_1_sets: 2,
  learners: 0,
  part_2_sets: 0,
  ...over,
});
const investigation = {
  experiments: [
    { experiment_id: "e1", lesson_title: "Fractions", experiment_code: "EXP-1" },
    { experiment_id: "e2", lesson_title: null, experiment_code: "EXP-2" },
  ],
} as unknown as InvestigationDetail;
const design = (lessons: LessonDesign[], conditions = ["C0", "C1", "C3"]) => ({
  lessons,
  raters: 4,
  draws: 5,
  conditions,
});

describe("resolveDesignView", () => {
  it("is loading until the design arrives", () => {
    expect(resolveDesignView(investigation, undefined)).toEqual({ kind: "loading" });
  });

  it("counts the scope from the lessons", () => {
    const view = resolveDesignView(investigation, design([lesson("e1", { learners: 2 }), lesson("e2")]));
    expect(view).toMatchObject({
      kind: "ready",
      scope: [
        [2, "lessons"],
        [6, "objectives"],
        [16, "class notes"],
        [2, "Part 2 cases"],
        [4, "raters"],
      ],
    });
  });

  it("describes the two parts, counting the lessons that reached Part 2", () => {
    const view = resolveDesignView(investigation, design([lesson("e1", { learners: 2 }), lesson("e2")]));
    if (view.kind !== "ready") {
      throw new Error("expected ready");
    }
    expect(view.parts[0][1]).toContain("under C0–C3, 5 draws each");
    expect(view.parts[1][1]).toContain("In 1 lessons");
  });

  it("titles each row by its lesson, falling back to the experiment code", () => {
    const view = resolveDesignView(investigation, design([lesson("e1"), lesson("e2")]));
    if (view.kind !== "ready") {
      throw new Error("expected ready");
    }
    expect(view.rows.map((row) => row.topic)).toEqual(["Fractions", "EXP-2"]);
  });
});
