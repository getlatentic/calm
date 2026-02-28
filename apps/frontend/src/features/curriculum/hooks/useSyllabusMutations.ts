import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/shared/api/client";
import { SyllabusWeek, SyllabusDay } from "./useSchemeOfWork";

export interface UpdateWeekPayload {
  topic?: string;
  objectives?: Record<string, unknown>;
}

export interface AddDayPayload {
  day_number: number;
  sub_topic: string;
  description?: string;
}

export interface UpdateDayPayload {
  sub_topic?: string;
  description?: string;
  day_number?: number;
}

export const useSyllabusMutations = () => {
  const queryClient = useQueryClient();

  // Invalidate scheme queries to refresh UI
  const invalidateScheme = () => {
    queryClient.invalidateQueries({ queryKey: ["personalization", "scheme"] });
  };

  const updateWeek = useMutation({
    mutationFn: async ({
      weekId,
      payload,
    }: {
      weekId: string;
      payload: UpdateWeekPayload;
    }) => {
      return apiFetch<SyllabusWeek>(`/personalization/weeks/${weekId}`, {
        method: "PUT",
        body: JSON.stringify(payload),
      });
    },
    onSuccess: () => invalidateScheme(),
  });

  const addDay = useMutation({
    mutationFn: async ({
      weekId,
      payload,
    }: {
      weekId: string;
      payload: AddDayPayload;
    }) => {
      return apiFetch<SyllabusDay>(`/personalization/weeks/${weekId}/days`, {
        method: "POST",
        body: JSON.stringify(payload),
      });
    },
    onSuccess: () => invalidateScheme(),
  });

  const updateDay = useMutation({
    mutationFn: async ({
      dayId,
      payload,
    }: {
      dayId: string;
      payload: UpdateDayPayload;
    }) => {
      return apiFetch<SyllabusDay>(`/personalization/days/${dayId}`, {
        method: "PUT",
        body: JSON.stringify(payload),
      });
    },
    onSuccess: () => invalidateScheme(),
  });

  const deleteDay = useMutation({
    mutationFn: async (dayId: string) => {
      return apiFetch<void>(`/personalization/days/${dayId}`, {
        method: "DELETE",
      });
    },
    onSuccess: () => invalidateScheme(),
  });

  return {
    updateWeek,
    addDay,
    updateDay,
    deleteDay,
  };
};
