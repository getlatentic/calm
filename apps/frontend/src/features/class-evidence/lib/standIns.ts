import type { ClassBand } from "@/features/learners/types";

import { BAND_LABEL } from "@/features/learners/lib/bands";

import type { StudyLearnerResult } from "../api/studyResults";

/** One class learner whose note is made from one study learner's marks. */
export type StandInPair = { studentId: string; studyStudentId: string };

/** The bands in the order a demonstration wants them shown: a strength, a middle, then a gap. */
const BAND_ORDER: ClassBand[] = ["extend", "reinforce", "remediate"];

/**
 * A suggested pairing: the class learners who have not answered, in name order, each taking a
 * study learner from a different band while there are bands left, then the rest in turn.
 */
export function suggestStandIns(
  classLearners: { answered: boolean; full_name: string; student_id: string }[],
  studyLearners: StudyLearnerResult[],
  count = 3,
): StandInPair[] {
  const free = classLearners
    .filter((learner) => !learner.answered)
    .sort((a, b) => a.full_name.localeCompare(b.full_name))
    .slice(0, count);
  const onePerBand = BAND_ORDER.flatMap((band) => {
    const found = studyLearners.find((learner) => learner.band === band);
    return found ? [found] : [];
  });
  const rest = studyLearners.filter((learner) => !onePerBand.includes(learner));
  const order = [...onePerBand, ...rest];
  return free.flatMap((learner, at) =>
    order[at] ? [{ studentId: learner.student_id, studyStudentId: order[at].student_id }] : [],
  );
}

/** The class learners a stand-in can be made for, as choices. */
export function learnerOptions(free: { full_name: string; student_id: string }[]): { label: string; value: string }[] {
  return free.map((learner) => ({ value: learner.student_id, label: learner.full_name }));
}

/** The study learners whose marks can be taken, each with their band and score. */
export function studyOptions(studyLearners: StudyLearnerResult[]): { label: string; value: string }[] {
  return studyLearners.map((learner) => ({
    value: learner.student_id,
    label: `${learner.full_name} · ${BAND_LABEL[learner.band]} · ${learner.correct} of ${learner.out_of}`,
  }));
}

/** What a screen reader calls the pair's class-learner and study-learner choices; pairs count from one. */
export const learnerLabel = (at: number): string => `Learner ${at + 1}`;
export const studyLearnerLabel = (at: number): string => `Study learner ${at + 1}`;

/** The request that makes the notes: each pair as the server names it. */
export function standInRequests(
  rows: { student: string; study: string }[],
): { student_id: string; study_student_id: string }[] {
  return rows.map((row) => ({ student_id: row.student, study_student_id: row.study }));
}
