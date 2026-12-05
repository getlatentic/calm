import { expect, it } from "vitest";

import { type ExitAssessmentViewInput, resolveExitAssessmentView } from "./exitAssessmentView";

const base: ExitAssessmentViewInput = {
  step: "assess",
  phase: "questions",
  hasItems: true,
  isCheckingSubmission: false,
  questionsLoading: false,
  questionsFailed: false,
  questionsLoaded: true,
  hasError: false,
  isSubmitting: false,
  isSubmittingSurvey: false,
  surveyComplete: false,
};

it("shows the lesson picker on the select step and the assessment on the assess step", () => {
  expect(resolveExitAssessmentView({ ...base, step: "select" })).toMatchObject({
    showLessonPicker: true,
    showAssess: false,
  });
  expect(resolveExitAssessmentView(base)).toMatchObject({ showLessonPicker: false, showAssess: true });
});

it("shows the questions only once the submission check is over", () => {
  expect(resolveExitAssessmentView(base).showQuestions).toBe(true);
  expect(resolveExitAssessmentView({ ...base, isCheckingSubmission: true }).showQuestions).toBe(false);
  expect(resolveExitAssessmentView({ ...base, hasItems: false }).showQuestions).toBe(false);
});

it("says no test was sent only for a loaded assessment without items", () => {
  expect(resolveExitAssessmentView({ ...base, hasItems: false }).showNoItems).toBe(true);
  expect(resolveExitAssessmentView({ ...base, hasItems: false, questionsLoaded: false }).showNoItems).toBe(false);
});

it("words the buttons by what is being sent, and holds the survey until complete", () => {
  expect(resolveExitAssessmentView({ ...base, isSubmitting: true }).submitLabel).toBe("Submitting…");
  const survey = resolveExitAssessmentView({ ...base, phase: "survey" });
  expect(survey).toMatchObject({
    showSurvey: true,
    surveyDisabled: true,
    showSurveyHint: true,
    surveyLabel: "Send my survey",
  });
  expect(resolveExitAssessmentView({ ...base, phase: "survey", surveyComplete: true })).toMatchObject({
    surveyDisabled: false,
    showSurveyHint: false,
  });
  expect(
    resolveExitAssessmentView({ ...base, phase: "survey", surveyComplete: true, isSubmittingSurvey: true }),
  ).toMatchObject({ surveyDisabled: true, surveyLabel: "Sending…" });
});
