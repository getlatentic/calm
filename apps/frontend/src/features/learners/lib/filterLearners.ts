import type { LearnerProfile } from "../types";

/** A class's learners by name, narrowed to those whose name holds what was typed. */
export function filterLearners(learners: LearnerProfile[], search: string): LearnerProfile[] {
  const wanted = search.trim().toLowerCase();
  return learners
    .filter((learner) => learner.full_name.toLowerCase().includes(wanted))
    .sort((a, b) => a.full_name.localeCompare(b.full_name));
}
