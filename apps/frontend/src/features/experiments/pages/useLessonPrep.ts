import { useAssessmentStatus } from "../hooks/useAssessmentStatus";
import { useExperimentSummary } from "../hooks/useExperiments";
import { usePendingStudentNotes } from "../hooks/usePendingStudentNotes";
import { useStudentNotesMade } from "../hooks/useStudentNotesMade";
import { assessmentFor, studentNotesFor } from "./lessonPrepStatus";

/** One lesson with how far its student notes and assessment have got. */
export function useLessonPrep(experimentId: string) {
  const experimentQuery = useExperimentSummary(experimentId);
  const pendingNotesQuery = usePendingStudentNotes(true);
  const notesMadeQuery = useStudentNotesMade(true);
  const experiment = experimentQuery.data;
  const planVersionId = experiment?.plan_version_id ?? null;
  const assessmentQuery = useAssessmentStatus(planVersionId ? [planVersionId] : [], true);

  return {
    experiment,
    isLoading: experimentQuery.isLoading || !experiment,
    studentNotes: studentNotesFor(planVersionId, notesMadeQuery.data, pendingNotesQuery.data ?? []),
    assessment: assessmentFor(planVersionId, assessmentQuery.data ?? []),
  };
}
