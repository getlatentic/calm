import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { getPreferences, type Preferences, switchMaterial } from "./api";

const PREFERENCES = ["teacherPreferences"] as const;

/** The signed-in teacher's settings, and what changes them. */
export function usePreferences() {
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: PREFERENCES, queryFn: getPreferences });

  const saved = (preferences: Preferences) => {
    queryClient.setQueryData(PREFERENCES, preferences);
    // What a lesson offers to make comes from the types the teacher has on.
    void queryClient.invalidateQueries({ queryKey: ["contentTypes"] });
  };
  const material = useMutation({
    mutationFn: ({ type, enabled }: { enabled: boolean; type: string; }) =>
      switchMaterial(type, enabled),
    onSuccess: saved,
  });
  return {
    preferences: query.data,
    isLoading: query.isLoading,
    isError: query.isError,
    switchMaterial: material.mutate,
    isSaving: material.isPending,
  };
}
