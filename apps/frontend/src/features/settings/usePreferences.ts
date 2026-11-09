import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  getPreferences,
  switchMaterial,
  switchReplay,
  type Preferences,
} from "./api";

const KEY = ["teacherPreferences"] as const;

/** The signed-in teacher's settings, and the switches that change them. */
export function usePreferences() {
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: KEY, queryFn: getPreferences });

  const saved = (preferences: Preferences) => {
    queryClient.setQueryData(KEY, preferences);
    // What a lesson offers to make comes from the types the teacher has on.
    void queryClient.invalidateQueries({ queryKey: ["contentTypes"] });
  };
  const material = useMutation({
    mutationFn: ({ type, enabled }: { type: string; enabled: boolean }) =>
      switchMaterial(type, enabled),
    onSuccess: saved,
  });
  const replay = useMutation({ mutationFn: switchReplay, onSuccess: saved });

  return {
    preferences: query.data,
    isLoading: query.isLoading,
    isError: query.isError,
    switchMaterial: material.mutate,
    switchReplay: replay.mutate,
    isSaving: material.isPending || replay.isPending,
  };
}
