import { expect, it } from "vitest";

import type { ExitAssessmentObjective } from "@/features/student/api/exitAssessment";

import {
  answeredByObjectiveOf,
  assessmentPhase,
  emptyFormValues,
  itemOffsetsOf,
  resolveDiagnostic,
} from "./exitAssessmentForm";

const objective = (id: string, items: number) =>
  ({
    lesson_objective_id: id,
    items: Array.from({ length: items }, (_, index) => ({ item_id: `${id}-${index}` })),
  }) as unknown as ExitAssessmentObjective;

const objectives = [objective("a", 2), objective("b", 1), objective("c", 3)];

it("starts every answer empty and every survey question open", () => {
  const values = emptyFormValues(objectives);
  expect(values.answers).toHaveLength(6);
  expect(values.answers[2]).toEqual({ item_id: "b-0", lesson_objective_id: "b", selected_option: "" });
  expect(values.survey.map((row) => row.lesson_objective_id)).toEqual(["a", "b", "c"]);
  expect(values.session).toEqual({ interest: null, affect: null });
});

it("places each objective's first answer after the ones before it", () => {
  expect(itemOffsetsOf(objectives)).toEqual([0, 2, 3]);
  expect(itemOffsetsOf([])).toEqual([]);
});

it("tallies answered and total per objective", () => {
  const answers = emptyFormValues(objectives).answers.map((answer, index) => ({
    ...answer,
    selected_option: index % 2 === 0 ? "A" : "",
  }));
  expect(answeredByObjectiveOf(answers)).toEqual({
    a: { answered: 1, total: 2 },
    b: { answered: 1, total: 1 },
    c: { answered: 1, total: 3 },
  });
});

it("moves from questions to survey to done", () => {
  const base = { diagnosticId: null, surveyDone: false, alreadySubmitted: false, surveyPending: false };
  expect(assessmentPhase(base)).toBe("questions");
  expect(assessmentPhase({ ...base, diagnosticId: "d" })).toBe("survey");
  expect(assessmentPhase({ ...base, diagnosticId: "d", surveyDone: true })).toBe("done");
  expect(assessmentPhase({ ...base, diagnosticId: "d", alreadySubmitted: true })).toBe("done");
  expect(assessmentPhase({ ...base, diagnosticId: "d", alreadySubmitted: true, surveyPending: true })).toBe("survey");
});

it("prefers the diagnostic just graded, then one an earlier visit left for this lesson", () => {
  const rows = [{ plan_version_id: "p", diagnostic_id: "old", survey_pending: true }];
  expect(resolveDiagnostic(rows, "p", null)).toEqual({
    diagnosticId: "old",
    alreadySubmitted: true,
    surveyPending: true,
  });
  expect(resolveDiagnostic(rows, "p", "new")).toEqual({
    diagnosticId: "new",
    alreadySubmitted: false,
    surveyPending: true,
  });
  expect(resolveDiagnostic(rows, "other", null)).toEqual({
    diagnosticId: null,
    alreadySubmitted: false,
    surveyPending: false,
  });
  expect(resolveDiagnostic(undefined, null, null).diagnosticId).toBeNull();
});
