import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useTeachingWorkspace } from "@/features/teaching-workspace/context/TeachingWorkspaceContext";

import {
  getStudyResults,
  getStudySources,
  importStudyResults,
} from "../api/studyResults";

const resultsKey = (workspaceId: string, lessonPeriodId: string) => [
  "study-results",
  workspaceId,
  lessonPeriodId,
];

/** The evaluation's class results on one lesson, once imported. */
export function useStudyResults(lessonPeriodId: string) {
  const { currentWorkspace } = useTeachingWorkspace();
  const workspaceId = currentWorkspace?.id ?? "";
  return useQuery({
    queryKey: resultsKey(workspaceId, lessonPeriodId),
    queryFn: () => getStudyResults(workspaceId, lessonPeriodId),
    enabled: Boolean(workspaceId && lessonPeriodId),
  });
}

/** The evaluation's lessons that have marked classwork to bring in. Read only when asked for. */
export function useStudySources(enabled: boolean) {
  return useQuery({
    queryKey: ["study-results", "sources"],
    queryFn: getStudySources,
    enabled,
  });
}

/** Brings one evaluation lesson's marked classwork onto this lesson. */
export function useImportStudyResults(lessonPeriodId: string) {
  const { currentWorkspace } = useTeachingWorkspace();
  const workspaceId = currentWorkspace?.id ?? "";
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (fromPlanVersionId: string) =>
      importStudyResults(workspaceId, lessonPeriodId, fromPlanVersionId),
    onSuccess: (results) => {
      queryClient.setQueryData(
        resultsKey(workspaceId, lessonPeriodId),
        results,
      );
    },
  });
}
