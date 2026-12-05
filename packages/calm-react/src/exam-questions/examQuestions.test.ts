import { expect, it } from "vitest";

import { groupSummary, marksLabel, marksText, type ExamQuestion, type ObjectiveQuestions } from "./examQuestions";

const question = (marks: number | null): ExamQuestion => ({ question: "Q", marks, answer: "", markingScheme: "" });
const group = (marks: (number | null)[], totalMarks: number): ObjectiveQuestions => ({
  unitId: "u",
  label: "L",
  questions: marks.map(question),
  totalMarks,
});

it("counts marks in the singular and the plural", () => {
  expect(marksText(1)).toBe("1 mark");
  expect(marksText(0)).toBe("0 marks");
});

it("sums up an objective's page by its questions and marks", () => {
  expect(groupSummary(group([1], 1))).toBe("1 question · 1 mark");
  expect(groupSummary(group([2, 3], 5))).toBe("2 questions · 5 marks");
});

it("labels a question's marks, and none when it has none", () => {
  expect(marksLabel(question(0))).toBe("0 marks");
  expect(marksLabel(question(null))).toBeNull();
});
