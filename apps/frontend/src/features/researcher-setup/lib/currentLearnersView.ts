import type { ResearchLearner } from "../types";

/** What the current-learners list shows for the class picked. */
export type CurrentLearnersView =
  { kind: "empty" } | { kind: "learners"; learners: ResearchLearner[] } | { kind: "noClassPicked" };

export function resolveCurrentLearners(input: {
  classId: string;
  learners: ResearchLearner[] | undefined;
}): CurrentLearnersView {
  if (!input.classId) {
    return { kind: "noClassPicked" };
  }
  if (!input.learners || input.learners.length === 0) {
    return { kind: "empty" };
  }
  return { kind: "learners", learners: input.learners };
}
