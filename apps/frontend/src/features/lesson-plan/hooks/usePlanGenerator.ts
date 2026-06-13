import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/shared/api/client";
import { FormValues } from "../schemas";

import { LessonStepStructured } from "@/shared/types/lesson-schema";

type CurriculumObjectiveRef = {
  curriculum_objective_id: string;
  objective_text: string;
  objective_order: number;
};

type LessonPlanObjective = {
  lesson_objective_id: string;
  objective_text: string;
  objective_order: number;
  curriculum_objective_id: string;
  curriculum_objective_text: string;
  kc_type: "concept" | "procedure" | "representation";
  kc_focus: string;
  source_form?: string | null;
  target_form?: string | null;
};

/** Response from plan generation or fetch, including optional NERDC fields. */
export type PlanGenerationResponse = {
  plan_id: string;
  version_id: string;
  session_plan: {
    steps: LessonStepStructured[];
    curriculum_objectives?: CurriculumObjectiveRef[] | null;
    lesson_plan_objectives?: LessonPlanObjective[] | null;
    course_id?: string;
    /** NERDC curriculum theme. */
    theme?: string | null;
    /** Expected prior knowledge from the previous lesson. */
    entry_behaviour?: string[] | null;
    /** Teaching/learning materials and resources. */
    instructional_materials?: string[] | null;
    /** Textbook and reference citations. */
    references?: string[] | null;
    /** Subject name. */
    subject?: string;
    /** Grade level. */
    grade?: string;
    /** Academic term. */
    term?: string;
    /** Week number. */
    week?: number;
    /** Curriculum topic. */
    topic?: string;
    /** Curriculum subtopic. */
    subtopic?: string;
    /** Track/stream. */
    track?: string;
  };
  session_id?: string;
  run_metadata?: {
    course_id?: string;
    [key: string]: unknown;
  };
  version_status?: string;
  approved_at?: string | null;
  approved_by?: string | null;
  artefact_id?: string;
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
  const activePlanId = initialPlanId && initialPlanId !== "new" ? initialPlanId : undefined;

  const { data: fetchedPlan, isLoading: isFetching } = useQuery({
    queryKey: ["plan", activePlanId],
    queryFn: () =>
      apiFetch<PlanGenerationResponse>(`/artefacts/lesson-plans/${activePlanId}`),
    enabled: !!activePlanId,
  });

  const generateMutation = useMutation({
    mutationFn: (payload: FormValues) =>
      apiFetch<PlanGenerationResponse>("/artefacts/lesson-plans/generate", {
        method: "POST",
        body: JSON.stringify({
          session_id: payload.session_id,
          teacher_id: payload.teacher_id,
        }),
      }),
    onSuccess: (data) => {
      // Pre-populate the cache for the new plan so it's ready upon redirect
      queryClient.setQueryData(["plan", data.plan_id], data);
    },
  });

  const approveMutation = useMutation({
    // approved_by is derived server-side from the signed-in teacher's identity
    // (the approve endpoint is gated to a teacher/research-manager) — no free text.
    mutationFn: (versionId: string) =>
      apiFetch<PlanApproveResponse>(
        `/artefacts/lesson-plans/versions/${versionId}/approve`,
        { method: "POST" }
      ),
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
