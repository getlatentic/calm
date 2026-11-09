import { useContentTypes, useLessonContent } from "@/features/content/hooks/useContent";
import { useSchemeOfWork } from "@/features/curriculum/hooks/useSchemeOfWork";
import { usePendingStudentNotes } from "@/features/experiments/hooks/usePendingStudentNotes";
import { useStudentNotesMade } from "@/features/experiments/hooks/useStudentNotesMade";
import { useSessionPlans } from "@/features/lesson-plan/hooks/useSessionPlans";
import { useTeachingWorkspace } from "@/features/teaching-workspace/context/TeachingWorkspaceContext";

import { approvedVersionOf, learnerRows, lessonOf, materialRows, planRow } from "../lib/lessonHome";

/** Everything a lesson's home shows, read from the lesson's plan, its content and its learners. */
export function useLessonHome(lessonPeriodId: string) {
  const { currentWorkspace } = useTeachingWorkspace();
  const scheme = useSchemeOfWork(currentWorkspace?.term_class_subject_id);
  const plans = useSessionPlans(lessonPeriodId);
  const types = useContentTypes();
  const approved = approvedVersionOf(plans.data ?? []);
  const planVersionId = approved?.version_id ?? null;
  const content = useLessonContent(planVersionId);
  const pending = usePendingStudentNotes(true);
  const made = useStudentNotesMade(true);

  const loaded = content.data ?? [];
  const rows = {
    plan: planRow(plans.data ?? [], lessonPeriodId),
    materials: materialRows(types.data ?? [], loaded, approved !== undefined),
    learners: learnerRows(loaded, lessonPeriodId, {
      made: planVersionId ? (made.data?.get(planVersionId) ?? 0) : 0,
      awaiting: (pending.data ?? []).filter((note) => note.plan_version_id === planVersionId).length,
    }),
  };

  return {
    lesson: lessonOf(scheme.data, lessonPeriodId),
    planVersionId,
    rows,
    isLoading: plans.isLoading || types.isLoading || scheme.isLoading,
    isError: plans.isError || types.isError,
  };
}
