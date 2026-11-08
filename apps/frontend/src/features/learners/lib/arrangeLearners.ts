import type { ClassLearner } from "../types";
import { BAND_ORDER } from "./bands";

/** Where a learner stands in the list: their band, greatest need first, then those with no test. */
const rankOf = (learner: ClassLearner): number =>
  learner.last_test ? BAND_ORDER.indexOf(learner.last_test.band) : BAND_ORDER.length;

/** A class's learners whose name holds the search, those who need the most help first. */
export function arrangeLearners(learners: ClassLearner[], search: string): ClassLearner[] {
  const wanted = search.trim().toLowerCase();
  return learners
    .filter((learner) => learner.full_name.toLowerCase().includes(wanted))
    .sort((a, b) => rankOf(a) - rankOf(b) || a.full_name.localeCompare(b.full_name));
}
