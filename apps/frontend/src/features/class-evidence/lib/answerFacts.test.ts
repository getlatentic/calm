import { expect, it } from "vitest";

import type { LearnerAnswer } from "../api/studyResults";

import { answerFacts } from "./answerFacts";

const answer = (fields: Partial<LearnerAnswer>) =>
  ({ correct: false, student_answer: "24", ...fields }) as LearnerAnswer;

it("calls a wrong answer wrong and shows the correction", () => {
  expect(answerFacts(answer({}))).toEqual({ verdict: "Wrong: ", given: "24", showsCorrection: true });
});

it("calls a right answer right and shows no correction", () => {
  expect(answerFacts(answer({ correct: true }))).toMatchObject({ verdict: "Right: ", showsCorrection: false });
});

it("says when no answer was kept", () => {
  expect(answerFacts(answer({ student_answer: "" })).given).toBe("No answer kept");
});
