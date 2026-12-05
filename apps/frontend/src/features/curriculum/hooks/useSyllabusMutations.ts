import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/shared/api/client";
import { SchemeOfWork, LessonPeriod } from "./useSchemeOfWork";

export type UpdateWeekPayload = {
  title?: string;
  objectives?: Record<string, unknown>;
}

export type AddLessonPeriodPayload = {
  period_number: number;
  subtopic_id: string;
}

export type UpdateLessonPeriodPayload = {
  subtopic_id?: string;
  period_number?: number;
}

/** A mutation of the syllabus that refreshes the scheme of work once it succeeds. */
function useSchemeMutation<Variables, Result>(mutationFn: (variables: Variables) => Promise<Result>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["teaching", "term-class-subject"] });
    },
  });
}

const sendJson = (method: "PUT" | "POST", payload: unknown): RequestInit => ({
  method,
  body: JSON.stringify(payload),
});

export const useSyllabusMutations = () => {
  const updateWeek = useSchemeMutation(({ weekId, payload }: { weekId: string; payload: UpdateWeekPayload }) =>
    apiFetch<SchemeOfWork>(`/teaching/scheme-of-work/${weekId}`, sendJson("PUT", payload))
  );

  const addDay = useSchemeMutation(({ weekId, payload }: { weekId: string; payload: AddLessonPeriodPayload }) =>
    apiFetch<LessonPeriod>(`/teaching/scheme-of-work/${weekId}/lesson-periods`, sendJson("POST", payload))
  );

  const updateDay = useSchemeMutation(({ dayId, payload }: { dayId: string; payload: UpdateLessonPeriodPayload }) =>
    apiFetch<LessonPeriod>(`/teaching/lesson-periods/${dayId}`, sendJson("PUT", payload))
  );

  const deleteDay = useSchemeMutation((dayId: string) =>
    apiFetch<void>(`/teaching/lesson-periods/${dayId}`, { method: "DELETE" })
  );

  return {
    updateWeek,
    addDay,
    updateDay,
    deleteDay,
  };
};
