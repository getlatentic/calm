import { describe, expect, it } from "vitest";

import type { LearnerClasswork } from "./types";

import { markView, objectivesWithQuestions, questionRows, scriptNote } from "./classworkView";

const classwork: LearnerClasswork = {
  questions: [
    { n: 1, lesson_objective_id: "o1", text: "2+2", answer: "4", answer_source: null },
    { n: 2, lesson_objective_id: "o1", text: "3+3", answer: null, answer_source: null },
    { n: 3, lesson_objective_id: "o2", text: "x", answer: null, answer_source: null },
  ],
  script: {
    teacher_total: "5/10",
    capture_complete: true,
    answers: [
      {
        n: 1,
        mark: "incorrect",
        uncertain: true,
        working: "2+2=5",
        misconception_code: "M1",
        misconception_why: "adds wrong",
      },
    ],
  },
};

describe("questionRows", () => {
  it("keeps the questions of one objective with the learner's marked answer", () => {
    const rows = questionRows(classwork, "o1");
    expect(rows.map((row) => row.n)).toEqual([1, 2]);
    expect(rows[0]).toMatchObject({
      expected: "4",
      working: "2+2=5",
      misconceptionCode: "M1",
      misconceptionNote: " — adds wrong",
      mark: { label: "incorrect (mark unclear)", variant: "warning" },
    });
    expect(rows[1]).toMatchObject({
      expected: "",
      hasExpected: false,
      hasWorking: false,
      hasMisconception: false,
      misconceptionNote: "",
    });
  });
});

describe("markView", () => {
  it("is not attempted without an answer, and secondary for an unknown mark", () => {
    expect(markView(undefined)).toEqual({ label: "not attempted", variant: "secondary" });
    expect(
      markView({
        n: 1,
        mark: "unmarked",
        uncertain: false,
        working: "",
        misconception_code: null,
        misconception_why: null,
      }).variant,
    ).toBe("secondary");
  });
});

describe("objectivesWithQuestions and scriptNote", () => {
  it("keeps only objectives that were asked", () => {
    expect(objectivesWithQuestions(classwork, [{ id: "o1" }, { id: "o9" }])).toEqual([{ id: "o1" }]);
  });

  it("says the total or that the script is missing", () => {
    expect(scriptNote(classwork)).toBe("Teacher's total: 5/10");
    expect(scriptNote({ ...classwork, script: null })).toBe("This learner's script was not captured.");
  });
});
