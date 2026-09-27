import { useMemo } from "react";

import { useAssessmentStatus } from "./useAssessmentStatus";
import { useExperiments } from "./useExperiments";
import { usePendingStudentNotes } from "./usePendingStudentNotes";
import { useStudentNotesMade } from "./useStudentNotesMade";
import { ExperimentSummary } from "../lib/experiments";
import { buildLessonPrepSteps, summariseLessonPrep, LessonPrepStep } from "../services/lessonPrep";

/** One lesson that still needs the teacher's attention, with its progress summary. */
export type PreparedLesson = {
  experiment: ExperimentSummary;
  doneCount: number;
  total: number;
  current?: LessonPrepStep;
};

/**
 * The teacher's lessons that still need attention — anywhere in the prep
 * lifecycle (plan → revision note → assessment → per-student notes) that isn't
 * done. Shared by the "Lessons to prepare" page and the home preview so both
 * agree on what's pending and the current step per lesson.
 */
export const useLessonsToPrepare = (teacherId?: string) => {
  const enabled = Boolean(teacherId);
  const experimentsQuery = useExperiments({ teacherId });
  const pendingNotesQuery = usePendingStudentNotes(enabled);
  const notesMadeQuery = useStudentNotesMade(enabled);
  const notesMade = notesMadeQuery.data;

  const planVersionIds = useMemo(
    () =>
      (experimentsQuery.data ?? [])
        .map((experiment) => experiment.plan_version_id)
        .filter((id): id is string => Boolean(id)),
    [experimentsQuery.data],
  );
  const assessmentQuery = useAssessmentStatus(planVersionIds, enabled);

  const assessmentByPlan = useMemo(() => {
    const byPlan = new Map<string, { ready: boolean; sent: boolean }>();
    for (const row of assessmentQuery.data ?? []) {
      byPlan.set(row.plan_version_id, { ready: row.has_assessment, sent: row.released });
    }
    return byPlan;
  }, [assessmentQuery.data]);

  const pendingNotesByPlan = useMemo(() => {
    const counts = new Map<string, number>();
    for (const note of pendingNotesQuery.data ?? []) {
      if (note.plan_version_id) {
        counts.set(note.plan_version_id, (counts.get(note.plan_version_id) ?? 0) + 1);
      }
    }
    return counts;
  }, [pendingNotesQuery.data]);

  const pending = useMemo<PreparedLesson[]>(() => {
    const assessmentFor = (pv: string | null | undefined) =>
      (pv && assessmentByPlan.get(pv)) || { ready: false, sent: false };
    const notesFor = (pv: string | null | undefined) => ({
      made: pv ? (notesMade?.get(pv) ?? 0) : 0,
      awaiting: pv ? (pendingNotesByPlan.get(pv) ?? 0) : 0,
    });

    return (experimentsQuery.data ?? [])
      .filter((experiment) => {
        const planIncomplete = !experiment.plan_version_id || !experiment.baseline_approved_by;
        const notePending =
          Boolean(experiment.baseline_approved_by) && !experiment.readiness.base_pack_approved;
        const assessmentPending =
          Boolean(experiment.baseline_approved_by) &&
          !assessmentFor(experiment.plan_version_id).sent;
        const studentNotesPending = notesFor(experiment.plan_version_id).awaiting > 0;
        return planIncomplete || notePending || assessmentPending || studentNotesPending;
      })
      .map((experiment) => {
        const steps = buildLessonPrepSteps(
          experiment,
          notesFor(experiment.plan_version_id),
          assessmentFor(experiment.plan_version_id),
        );
        const { doneCount, total, current } = summariseLessonPrep(steps);
        return { experiment, doneCount, total, current };
      });
  }, [experimentsQuery.data, assessmentByPlan, pendingNotesByPlan, notesMade]);

  return {
    pending,
    isLoading: experimentsQuery.isLoading,
    hasTeacher: enabled,
  };
};
