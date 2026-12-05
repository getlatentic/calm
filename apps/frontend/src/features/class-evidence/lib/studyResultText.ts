import type { StudyLearnerResult, StudySource } from "../api/studyResults";

export const learnerCount = (n: number): string => `${n} ${n === 1 ? "learner" : "learners"}`;

/** The misconceptions a study learner showed, once each, after a dot; nothing when there are none. */
export function misconceptionSuffix(learner: StudyLearnerResult): string {
  const codes = [...new Set(learner.objectives.flatMap((objective) => objective.misconceptions))];
  return codes.length > 0 ? ` · ${codes.join(", ")}` : "";
}

/** The evaluation lessons to take marks from, each with how many learners it has. */
export function sourceOptions(sources: StudySource[]): { label: string; value: string; }[] {
  return sources.map((source) => ({
    value: source.plan_version_id,
    label: `${source.lesson_title} · ${learnerCount(source.learners)}`,
  }));
}
