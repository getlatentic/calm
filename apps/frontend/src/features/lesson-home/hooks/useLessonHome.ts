import { useQueries } from "@tanstack/react-query";

import { findContent } from "@/features/content/api/content";
import { useClassContentTypes } from "@/features/content/hooks/useContent";
import { useSchemeOfWork } from "@/features/curriculum/hooks/useSchemeOfWork";
import { usePendingStudentNotes } from "@/features/experiments/hooks/usePendingStudentNotes";
import { useStudentNotesMade } from "@/features/experiments/hooks/useStudentNotesMade";
import { useStudyResults } from "@/features/class-evidence/hooks/useStudyResults";
import { useSessionPlans, type PlanVersionSummary } from "@/features/lesson-plan/hooks/useSessionPlans";
import { useTeachingWorkspace } from "@/features/teaching-workspace/context/TeachingWorkspaceContext";

import {
  approvedVersionOf,
  learnerRows,
  lessonOf,
  materialRows,
  planRow,
  versionsWithMaterials,
} from "../lib/lessonHome";
import { importedLearnerCount, noteCounts } from "../lib/learnerEvidence";

/** The class's content made from every version of the plan that has materials, newest first. */
function useLoadedContent(versions: PlanVersionSummary[]) {
  // Materials stay with the version they were made from, so every version that was ever approved
  // is read, and the newest of each type is the lesson's.
  const contents = useQueries({
    queries: versionsWithMaterials(versions).map((versionId) => ({
      queryKey: ["content", "lesson", versionId],
      queryFn: () => findContent(versionId),
    })),
  });
  return contents
    .flatMap((query) => query.data ?? [])
    .sort((a, b) => (b.created_at ?? "").localeCompare(a.created_at ?? ""));
}

/** What the learners have done for the lesson: their notes, and the results imported for it. */
function useLearnerEvidence(lessonPeriodId: string, planVersionId: string | null) {
  const studyResults = useStudyResults(lessonPeriodId);
  const pending = usePendingStudentNotes(true);
  const made = useStudentNotesMade(true);
  return {
    notes: noteCounts(made.data, pending.data, planVersionId),
    study: { planApproved: planVersionId !== null, importedLearners: importedLearnerCount(studyResults.data) },
  };
}

/** Everything a lesson's home shows, read from the lesson's plan, its content and its learners. */
export function useLessonHome(lessonPeriodId: string) {
  const { currentWorkspace } = useTeachingWorkspace();
  const scheme = useSchemeOfWork(currentWorkspace?.term_class_subject_id);
  const plans = useSessionPlans(lessonPeriodId);
  const types = useClassContentTypes();
  const versions = plans.data ?? [];
  const planVersionId = approvedVersionOf(versions)?.version_id ?? null;
  const loaded = useLoadedContent(versions);
  const evidence = useLearnerEvidence(lessonPeriodId, planVersionId);
  const rows = {
    plan: planRow(versions, lessonPeriodId),
    materials: materialRows(types.data ?? [], loaded, planVersionId, lessonPeriodId),
    learners: learnerRows(loaded, lessonPeriodId, evidence.notes, evidence.study),
  };

  return {
    lesson: lessonOf(scheme.data, lessonPeriodId),
    planVersionId,
    rows,
    isLoading: plans.isLoading || types.isLoading || scheme.isLoading,
    isError: plans.isError || types.isError,
  };
}
