import type { EvaluationObjective, EvaluationRubricCriterion } from "../types";

const pluralSuffix = (count: number) => (count === 1 ? "" : "s");

/** "1 objective", "3 objectives". */
export function objectiveCount(count: number): string {
  return `${count} objective${pluralSuffix(count)}`;
}

/** The objective as a rater reads it: its text, or its id when it has none. */
export function objectiveLine(objective: EvaluationObjective): string {
  return objective.objective_text ?? objective.lesson_objective_id;
}

/** The rubric criteria as the intro screen names them. */
export function rubricLabels(rubric: EvaluationRubricCriterion[]): string[] {
  return rubric.map((criterion) => criterion.display_label ?? criterion.label);
}

/** The one-based number shown beside the objective at a zero-based index. */
export function objectiveNumber(index: number): number {
  return index + 1;
}

/** "2 objectives · 1 mastered section", the summary line of the reference aids. */
export function referenceAidsSummary(objectives: number, masteredSections: number): string {
  const sections = `${masteredSections} mastered section${pluralSuffix(masteredSections)}`;
  return `${objectiveCount(objectives)} · ${sections}`;
}

/** The label of a jump link: its one-based number and the step's title. */
export function stepJumpLabel(index: number, title: null | string | undefined): string {
  const name = title ?? `Section ${index + 1}`;
  return `${index + 1}. ${name}`;
}
