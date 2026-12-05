import { expect, it } from "vitest";

import type { ExitAssessmentObjective } from "@/features/student/api/exitAssessment";

import { lessonChoiceLabel, numberedQuestions, objectiveTitle, submittedView } from "./exitAssessmentRows";

const item = (id: string) =>
  ({ item_id: id, stem: `stem ${id}`, options: { A: "a", B: "b" } }) as ExitAssessmentObjective["items"][number];
const objectives: ExitAssessmentObjective[] = [
  { lesson_objective_id: "o1", objective_text: "Add fractions", items: [item("i1"), item("i2")] },
  { lesson_objective_id: "o2", objective_text: null, items: [item("i3")] },
];

it("labels a lesson with its week only when it has one", () => {
  expect(lessonChoiceLabel({ subject: "Maths", week: 3 })).toBe("Maths · Week 3");
  expect(lessonChoiceLabel({ subject: "Maths", week: null })).toBe("Maths");
  expect(lessonChoiceLabel({ subject: "Maths" })).toBe("Maths");
});

it("names an objective by its text, else its id", () => {
  expect(objectiveTitle(objectives[0])).toBe("Add fractions");
  expect(objectiveTitle(objectives[1])).toBe("o2");
});

it("numbers questions continuously across objectives from the form's offsets", () => {
  const questions = numberedQuestions(objectives, [0, 2]);
  expect(questions.map((q) => [q.itemId, q.fieldIndex, q.number])).toEqual([
    ["i1", 0, 1],
    ["i2", 1, 2],
    ["i3", 2, 3],
  ]);
  expect(questions[0]?.options).toEqual([
    ["A", "a"],
    ["B", "b"],
  ]);
});

it("tallies only objectives that have an answer count, numbering by position", () => {
  const view = submittedView(objectives, { o2: { answered: 1, total: 1 } }, false);
  expect(view.tallies).toEqual([{ id: "o2", text: "1/1 answered: Objective 2" }]);
  expect(view.title).toBe("Recorded ✓ — your answers were graded.");
  expect(view.tallyHidden).toBe(false);
});

it("says so, and hides the tally, when the assessment was taken before", () => {
  const view = submittedView(objectives, {}, true);
  expect(view).toMatchObject({ title: "You have already taken this assessment.", tallyHidden: true });
  expect(view.note).toBe("Your personalised revision note appears in your lessons once your teacher approves it.");
});
