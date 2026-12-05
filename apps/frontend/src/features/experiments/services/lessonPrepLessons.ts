import type { ExperimentSummary } from "../lib/experiments";
import { buildLessonPrepSteps, summariseLessonPrep, type LessonPrepStep } from "./lessonPrep";

export type AssessmentState = { ready: boolean; sent: boolean };

type AssessmentRow = { plan_version_id: string; has_assessment: boolean; released: boolean };
type PendingNote = { plan_version_id?: string | null };

/** One lesson, with its progress summary. */
export type PreparedLesson = {
  experiment: ExperimentSummary;
  doneCount: number;
  total: number;
  current?: LessonPrepStep;
  /** Whether the teacher still has something to do on it. */
  needsAttention: boolean;
};

export type LessonPrepInputs = {
  assessmentByPlan: Map<string, AssessmentState>;
  pendingNotesByPlan: Map<string, number>;
  notesMade: Map<string, number> | undefined;
};

const NO_ASSESSMENT: AssessmentState = { ready: false, sent: false };

export const assessmentStateByPlan = (rows: AssessmentRow[]): Map<string, AssessmentState> =>
  new Map(rows.map((row) => [row.plan_version_id, { ready: row.has_assessment, sent: row.released }]));

export const pendingNotesCountByPlan = (notes: PendingNote[]): Map<string, number> => {
  const counts = new Map<string, number>();
  notes.forEach((note) => {
    if (note.plan_version_id) {
      counts.set(note.plan_version_id, (counts.get(note.plan_version_id) ?? 0) + 1);
    }
  });
  return counts;
};

const needsAttention = (
  experiment: ExperimentSummary,
  assessment: AssessmentState,
  awaitingNotes: number,
): boolean => {
  const approved = Boolean(experiment.baseline_approved_by);
  const planIncomplete = !experiment.plan_version_id || !approved;
  const notePending = approved && !experiment.readiness.base_pack_approved;
  const assessmentPending = approved && !assessment.sent;
  return planIncomplete || notePending || assessmentPending || awaitingNotes > 0;
};

/** One lesson with its prep steps summarised and whether it still needs the teacher. */
export const prepareLesson = (
  experiment: ExperimentSummary,
  inputs: LessonPrepInputs,
): PreparedLesson => {
  const planId = experiment.plan_version_id;
  const assessment = (planId && inputs.assessmentByPlan.get(planId)) || NO_ASSESSMENT;
  const notes = {
    made: planId ? (inputs.notesMade?.get(planId) ?? 0) : 0,
    awaiting: planId ? (inputs.pendingNotesByPlan.get(planId) ?? 0) : 0,
  };
  const { doneCount, total, current } = summariseLessonPrep(
    buildLessonPrepSteps(experiment, notes, assessment),
  );
  return {
    experiment,
    doneCount,
    total,
    current,
    needsAttention: needsAttention(experiment, assessment, notes.awaiting),
  };
};
