import type { OnBehalfObjective } from "../api/onBehalf";
import type { WorkedQuestion } from "./markedWork";

/** A Select item cannot carry an empty value, so "no student yet" uses this one. */
export const NO_STUDENT = "none";

type Learner = { full_name: string; student_id: string; };
type Option = { label: string; value: string; };

export function studentOptions(available: Learner[]): Option[] {
  return [
    { value: NO_STUDENT, label: "— pick a student to record —" },
    ...available.map((learner) => ({ value: learner.student_id, label: learner.full_name })),
  ];
}

export const studentChoiceValue = (selectedStudentId: string) => selectedStudentId || NO_STUDENT;

/** The student id a picker choice stands for; the placeholder choice stands for none. */
export const studentIdOfChoice = (choice: string) => (choice === NO_STUDENT ? "" : choice);

/** How many students are left to record, and a nudge when no classwork items exist. */
export function rosterLine(input: { availableCount: number; itemCount: number; learnerCount: number; }): string {
  const plural = input.learnerCount === 1 ? "" : "s";
  const nudge =
    input.itemCount === 0 ? " No classwork items entered yet — you can still record per-objective scores." : "";
  return `${input.availableCount} of ${input.learnerCount} student${plural} left to record.${nudge}`;
}

export const saveErrorMessage = (error: unknown) =>
  error instanceof Error && error.message !== "" ? error.message : "Could not save — please try again.";

export const objectiveLabel = (objective: OnBehalfObjective) => objective.objective_text?.length ? objective.objective_text : objective.lesson_objective_id;

export const objectiveOptions = (objectives: OnBehalfObjective[]): Option[] =>
  objectives.map((objective) => ({ value: objective.lesson_objective_id, label: objectiveLabel(objective) }));

export const withoutQuestion = (questions: WorkedQuestion[], id: string) =>
  questions.filter((other) => other.id !== id);

export const withQuestionChanged = (questions: WorkedQuestion[], id: string, next: Partial<WorkedQuestion>) =>
  questions.map((found) => (found.id === id ? { ...found, ...next } : found));
