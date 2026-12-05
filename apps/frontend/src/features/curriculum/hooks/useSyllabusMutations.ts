import { useMutation, useQueryClient } from "@tanstack/react-query";

import { apiFetch } from "@/shared/api/client";

import { LessonPeriod, SchemeOfWork } from "./useSchemeOfWork";

export type UpdateWeekPayload = {
  objectives?: Record<string, unknown>;
  title?: string;
};

export type AddLessonPeriodPayload = {
  period_number: number;
  subtopic_id: string;
};

export type UpdateLessonPeriodPayload = {
  period_number?: number;
  subtopic_id?: string;
};

/** A mutation of the syllabus that refreshes the scheme of work once it succeeds. */
function useSchemeMutation<Variables, Result>(mutationFn: (variables: Variables) => Promise<Result>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["teaching", "term-class-subject"] });
    },
  });
}

const sendJson = (method: "POST" | "PUT", payload: unknown): RequestInit => ({
  method,
  body: JSON.stringify(payload),
});

export const useSyllabusMutations = () => {
  const updateWeek = useSchemeMutation(({ weekId, payload }: { payload: UpdateWeekPayload; weekId: string }) =>
    apiFetch<SchemeOfWork>(`/teaching/scheme-of-work/${weekId}`, sendJson("PUT", payload)),
  );

  const addDay = useSchemeMutation(({ weekId, payload }: { payload: AddLessonPeriodPayload; weekId: string }) =>
    apiFetch<LessonPeriod>(`/teaching/scheme-of-work/${weekId}/lesson-periods`, sendJson("POST", payload)),
  );

  const updateDay = useSchemeMutation(({ dayId, payload }: { dayId: string; payload: UpdateLessonPeriodPayload }) =>
    apiFetch<LessonPeriod>(`/teaching/lesson-periods/${dayId}`, sendJson("PUT", payload)),
  );

  const deleteDay = useSchemeMutation((dayId: string) =>
    apiFetch<undefined>(`/teaching/lesson-periods/${dayId}`, { method: "DELETE" }),
  );

  return {
    updateWeek,
    addDay,
    updateDay,
    deleteDay,
  };
};
