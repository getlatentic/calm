import { useMemo } from "react";

import { useAssessmentStatus } from "./useAssessmentStatus";
import { useExperiments } from "./useExperiments";
import { usePendingStudentNotes } from "./usePendingStudentNotes";
import { useStudentNotesMade } from "./useStudentNotesMade";
import { ExperimentSummary } from "../lib/experiments";
import {
  assessmentStateByPlan,
  pendingNotesCountByPlan,
  prepareLesson,
  type PreparedLesson,
} from "../services/lessonPrepLessons";

export type { PreparedLesson };

/** An ended lesson is closed: it takes no more work, so it is not the teacher's to prepare. */
export const isOpen = (experiment: ExperimentSummary): boolean =>
  experiment.lifecycle_status !== "ended";

/**
 * The teacher's lessons, each with its progress, and those that still need
 * attention — anywhere in the prep lifecycle (plan → revision note → assessment
 * → per-student notes) that isn't done. Shared by the "Lessons to prepare" page,
 * its "All lessons" view and the home preview so all agree on what's pending and
 * the current step per lesson.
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

  const assessmentByPlan = useMemo(
    () => assessmentStateByPlan(assessmentQuery.data ?? []),
    [assessmentQuery.data],
  );
  const pendingNotesByPlan = useMemo(
    () => pendingNotesCountByPlan(pendingNotesQuery.data ?? []),
    [pendingNotesQuery.data],
  );

  const lessons = useMemo<PreparedLesson[]>(
    () =>
      (experimentsQuery.data ?? [])
        .filter(isOpen)
        .map((experiment) =>
          prepareLesson(experiment, { assessmentByPlan, pendingNotesByPlan, notesMade }),
        ),
    [experimentsQuery.data, assessmentByPlan, pendingNotesByPlan, notesMade],
  );

  const pending = useMemo(() => lessons.filter((lesson) => lesson.needsAttention), [lessons]);

  return {
    pending,
    all: lessons,
    isLoading: experimentsQuery.isLoading,
    hasTeacher: enabled,
  };
};
