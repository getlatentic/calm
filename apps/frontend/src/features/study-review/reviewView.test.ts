import { describe, expect, it } from "vitest";

import type { LessonObjective } from "./objectives";

import { classworkSummary, comparedSummary, objectiveSections, stateAside, taughtView } from "./reviewView";

const objective = {
  id: "o1",
  text: "Add fractions",
  curriculumTarget: null,
  steps: [
    { step_id: "s1", title: "Warm up", content: "c", activities: [{ who: "teacher", what: "asks" }] },
    { step_id: "s2", title: "Practice", content: "d" },
  ],
  questions: [],
} as unknown as LessonObjective;

describe("taughtView", () => {
  it("marks which steps have activities and a teacher's note", () => {
    const note = { sections: [{ step_id: "s2", body: "Note" }] } as never;
    const view = taughtView(objective, note);
    expect(view.hasTarget).toBe(false);
    expect(view.hasQuestions).toBe(false);
    expect(view.steps.map((step) => [step.hasActivities, step.hasBody])).toEqual([
      [true, false],
      [false, true],
    ]);
  });

  it("has no notes without a lesson note", () => {
    expect(taughtView(objective, undefined).steps.every((step) => !step.hasBody)).toBe(true);
  });
});

describe("objectiveSections", () => {
  it("numbers objectives from one in the heading", () => {
    expect(objectiveSections([objective])[0]).toMatchObject({ ordinal: 1, title: "1. Add fractions" });
  });
});

describe("stateAside", () => {
  it("joins capitalised band and mastery, or is null", () => {
    expect(stateAside({ objectiveId: "o", band: "extend", mastery: "3 of 4 correct", misconception: null })).toBe(
      "Extend · 3 of 4 correct",
    );
    expect(stateAside(undefined)).toBeNull();
  });
});

describe("summaries", () => {
  it("counts class work questions with the right plural", () => {
    const classwork = { questions: [{ lesson_objective_id: "o1" }], script: null } as never;
    expect(classworkSummary(classwork, "o1")).toBe("The learner's class work · 1 question");
    expect(classworkSummary(classwork, "o2")).toBe("The learner's class work · 0 questions");
  });

  it("says how many objectives were compared", () => {
    expect(comparedSummary(2, 5)).toBe("Compared on 2 of 5 objectives, those with marked class work");
  });
});
