import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  approveLessonNoteDraft,
  createLessonNoteDraft,
  getLessonNoteDraft,
  latestLessonNoteDraft,
  listMaterials,
} from "../api/materials";

export function useMaterials() {
  return useQuery({
    queryKey: ["materials"],
    queryFn: listMaterials,
    staleTime: Infinity,
  });
}

export function useLatestLessonNoteDraft(planVersionId: string | null) {
  return useQuery({
    queryKey: ["lessonNoteDraft", "latest", planVersionId],
    queryFn: () => latestLessonNoteDraft(planVersionId as string),
    enabled: Boolean(planVersionId),
  });
}

export function useLessonNoteDraft(artefactId: string) {
  return useQuery({
    queryKey: ["lessonNoteDraft", artefactId],
    queryFn: () => getLessonNoteDraft(artefactId),
    enabled: Boolean(artefactId),
  });
}

export function useCreateLessonNoteDraft(planVersionId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => createLessonNoteDraft(planVersionId as string),
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: ["lessonNoteDraft", "latest", planVersionId],
      }),
  });
}

export function useApproveLessonNoteDraft(artefactId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (expectedVersion: number) =>
      approveLessonNoteDraft(artefactId, expectedVersion),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["lessonNoteDraft"] }),
  });
}
