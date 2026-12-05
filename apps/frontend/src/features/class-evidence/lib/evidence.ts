import type { ClassBand, ClassLearner } from "@/features/learners/types";

import { BAND_LABEL } from "@/features/learners/lib/bands";
import { scoreText } from "@/features/learners/lib/learnerResults";

/** What the evidence list is narrowed to: everyone, one band, or those who have not answered. */
export type EvidenceFilter = "all" | "none" | ClassBand;

const FILTERS: { key: EvidenceFilter; label: string }[] = [
  { key: "all", label: "All" },
  { key: "remediate", label: BAND_LABEL.remediate },
  { key: "reinforce", label: BAND_LABEL.reinforce },
  { key: "extend", label: BAND_LABEL.extend },
  { key: "none", label: "Not answered" },
];

const filterKeyOf = (learner: ClassLearner): Exclude<EvidenceFilter, "all"> =>
  learner.last_test ? learner.last_test.band : "none";

export function filterEvidence(learners: ClassLearner[], filter: EvidenceFilter): ClassLearner[] {
  return filter === "all" ? learners : learners.filter((learner) => filterKeyOf(learner) === filter);
}

/** How many learners each filter would show. */
export function evidenceCounts(learners: ClassLearner[]): Record<EvidenceFilter, number> {
  const counts: Record<EvidenceFilter, number> = {
    all: learners.length,
    remediate: 0,
    reinforce: 0,
    extend: 0,
    none: 0,
  };
  learners.forEach((learner) => {
    counts[filterKeyOf(learner)] += 1;
  });
  return counts;
}

/** One filter button: what it says, how many it would show, and whether it is the one chosen. */
export type FilterChoice = { count: number; isSelected: boolean; key: EvidenceFilter; label: string };

export function filterChoices(selected: EvidenceFilter, counts: Record<EvidenceFilter, number>): FilterChoice[] {
  return FILTERS.map(({ key, label }) => ({ key, label, count: counts[key], isSelected: key === selected }));
}

/** What the evidence list shows for one learner: their score when they answered, and their band or that they did not. */
export function evidenceRowFacts(learner: ClassLearner, lessonPeriodId: string) {
  const test = learner.last_test;
  return {
    href: `/app/lessons/${lessonPeriodId}/evidence/${learner.student_id}`,
    scored: test ? scoreText(test.correct, test.out_of) : null,
    status: test ? BAND_LABEL[test.band] : "Not answered",
  };
}

/** The class learners the stand-ins pair up: who has answered the class test and who has not. */
export function answeredLearners(
  learners: ClassLearner[],
): { answered: boolean; full_name: string; student_id: string }[] {
  return learners.map((learner) => ({
    student_id: learner.student_id,
    full_name: learner.full_name,
    answered: learner.last_test !== null,
  }));
}
