import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/shared/api/client";
import { FormValues } from "../schemas";

import { LessonStepStructured } from "@/shared/types/lesson-schema";

export type PlanGenerationResponse = {
  plan_id: string;
  version_id: string;
  lesson_plan_markdown: string;
  plan_ir: {
    steps: LessonStepStructured[];
    course_id?: string; // Optional, might be in plan_ir
  };
  session_id?: string;
  run_metadata?: {
    course_id?: string;
    [key: string]: unknown;
  };
  version_status?: string;
  approved_at?: string | null;
  approved_by?: string | null;
  compiled_pack_id?: string;
};

type PlanApproveResponse = {
  plan_id: string;
  version_id: string;
  status: string;
  approved_at: string | null;
  approved_by: string | null;
};

export const usePlanGenerator = (initialPlanId?: string) => {
  const queryClient = useQueryClient();

  const { data: fetchedPlan, isLoading: isFetching } = useQuery({
    queryKey: ["plan", initialPlanId],
    queryFn: () => apiFetch<PlanGenerationResponse>(`/plans/${initialPlanId}`),
    enabled: !!initialPlanId,
  });

  const generateMutation = useMutation({
    mutationFn: (payload: FormValues) =>
      apiFetch<PlanGenerationResponse>("/plans/generate", {
        method: "POST",
        body: JSON.stringify({
          session_id: payload.session_id,
          time_budget_minutes: payload.time_budget_minutes,
          pedagogy_preferences: payload.pedagogy_preferences,
          language_level: payload.language_level,
          teacher_id: payload.teacher_id,
        }),
      }),
    onSuccess: (data) => {
      // Pre-populate the cache for the new plan so it's ready upon redirect
      queryClient.setQueryData(["plan", data.plan_id], data);
    },
  });

  const approveMutation = useMutation({
    mutationFn: (versionId: string) =>
      apiFetch<PlanApproveResponse>("/plans/approve", {
        method: "POST",
        body: JSON.stringify({ version_id: versionId, approved_by: "teacher" }),
      }),
    onSuccess: (data) => {
      // Update the *current* query data (we assume we are viewing the plan we approved)
      // Since version_id is unique, we could search for it, but typically we approve the *active* plan.
      // We need the plan_id to update the correct cache key.
      if (data.plan_id) {
        queryClient.setQueryData<PlanGenerationResponse>(
          ["plan", data.plan_id],
          (old) => {
            if (!old) return old;
            return {
              ...old,
              version_status: data.status,
              approved_at: data.approved_at,
              approved_by: data.approved_by,
            };
          }
        );
      }
    },
  });

  // Prefer fetched plan (persistent), fallback to just-generated plan (ephemeral before redirect)
  const planData = fetchedPlan || generateMutation.data || null;

  return {
    planData,
    generate: generateMutation.mutate,
    approve: approveMutation.mutate,
    isGenerating: generateMutation.isPending,
    isApproving: approveMutation.isPending,
    isFetching,
    generateError: generateMutation.error,
    approveError: approveMutation.error,
  };
};
