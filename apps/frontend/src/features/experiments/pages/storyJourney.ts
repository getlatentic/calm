import type { ExperimentDetail } from "../lib/experiments";

type Curriculum = {
  subject?: string | null;
  grade?: string | null;
  term?: string | null;
  week?: number | string | null;
};

/** Subject, grade, term and week of the lesson, those that are known. */
export function curriculumPlace(curriculum: Curriculum | null | undefined): string[] {
  return [
    curriculum?.subject,
    curriculum?.grade,
    curriculum?.term,
    curriculum?.week != null ? `Week ${curriculum.week}` : null,
  ].filter((part): part is string => Boolean(part));
}

/** The lesson objectives as the story's tables take them: an id and its text. */
export function storyObjectives(
  planObjectives: { lesson_objective_id?: string | null; objective_text?: string | null }[] | undefined,
) {
  return (planObjectives ?? []).map((objective) => ({
    id: objective.lesson_objective_id ?? "",
    text: objective.objective_text ?? "",
  }));
}

/** The H2 focal case of one learner, if the learner was a focal learner. */
export function focalCaseOf(experiment: ExperimentDetail | undefined, learnerId: string | undefined) {
  return (experiment?.executions ?? [])
    .filter((execution) => execution.hypothesis === "H2")
    .flatMap((execution) => execution.focal_cases ?? [])
    .find((item) => item.learner_id === learnerId);
}
