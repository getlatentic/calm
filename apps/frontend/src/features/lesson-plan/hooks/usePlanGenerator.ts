import { LessonStepStructured } from "@calm/react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  approveLessonPlan,
  closeLessonPlan,
  generateContent,
} from "@/features/content/api/content";
import { apiFetch } from "@/shared/api/client";
import { type JobAccepted, runJob } from "@/shared/api/jobs";

import type { FormValues } from "../schemas";


/** What a plan is generated from: the lesson, and the teacher it is for. */
export type GenerateRequest = Pick<FormValues, "session_id" | "teacher_id">;

type CurriculumObjectiveRef = {
  curriculum_objective_id: string;
  objective_order: number;
  objective_text: string;
};

type LessonPlanObjective = {
  curriculum_objective_id: string;
  curriculum_objective_text: string;
  kc_focus: string;
  kc_type: "concept" | "procedure" | "representation";
  lesson_objective_id: string;
  objective_order: number;
  objective_text: string;
  source_form?: null | string;
  target_form?: null | string;
};

/** Response from plan generation or fetch, including optional NERDC fields. */
export type PlanGenerationResponse = {
  approved_at?: null | string;
  approved_by?: null | string;
  artefact_id?: string;
  closed_at?: null | string;
  /** Why the teacher discarded this draft or took its approval back. */
  closed_reason?: null | string;
  plan_id: string;
  run_metadata?: {
    [key: string]: unknown;
    course_id?: string;
  };
  session_id?: string;
  session_plan: {
    course_id?: string;
    curriculum_objectives?: CurriculumObjectiveRef[] | null;
    /** Expected prior knowledge from the previous lesson. */
    entry_behaviour?: null | string[];
    /** Grade level. */
    grade?: string;
    /** Teaching/learning materials and resources. */
    instructional_materials?: null | string[];
    lesson_plan_objectives?: LessonPlanObjective[] | null;
    /** Textbook and reference citations. */
    references?: null | string[];
    steps: LessonStepStructured[];
    /** Subject name. */
    subject?: string;
    /** Curriculum subtopic. */
    subtopic?: string;
    /** Academic term. */
    term?: string;
    /** NERDC curriculum theme. */
    theme?: null | string;
    /** Curriculum topic. */
    topic?: string;
    /** Track/stream. */
    track?: string;
    /** Week number. */
    week?: number;
  };
  /** Where the plan breaks the lesson document or leaves the lesson-plan spec unmet. */
  unmet_requirements?: string[];
  version_id: string;
  /** `draft`, `approved`, or `rejected` and `withdrawn` for a version the teacher closed. */
  version_status?: string;
};

/**
 * A plan as it stands. A page opened by a version's id shows that plan's latest version, since a
 * chat with the agent that wrote it adds versions to the plan, not to the one that was opened.
 */
export async function latestVersionOf(
  id: string,
): Promise<PlanGenerationResponse> {
  const opened = await apiFetch<PlanGenerationResponse>(
    `/artefacts/lesson-plans/${id}`,
  );
  return opened.plan_id === id
    ? opened
    : apiFetch<PlanGenerationResponse>(
        `/artefacts/lesson-plans/${opened.plan_id}`,
      );
}

/** Drafting runs as a job for its minutes; asking again for the same lesson while it runs follows the same job. */
function useGeneratePlan() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: GenerateRequest) => {
      const drafted = await runJob<{ plan_id: string }>(() =>
        apiFetch<JobAccepted>("/artefacts/lesson-plans/generate", {
          method: "POST",
          body: JSON.stringify({
            session_id: payload.session_id,
            teacher_id: payload.teacher_id,
          }),
        }),
      );
      return apiFetch<PlanGenerationResponse>(
        `/artefacts/lesson-plans/${drafted.plan_id}`,
      );
    },
    onSuccess: (data) => {
      // Pre-populate the cache for the new plan so it's ready upon redirect
      queryClient.setQueryData(["plan", data.plan_id], data);
    },
  });
}

function useApprovePlan() {
  const queryClient = useQueryClient();
  return useMutation({
    // The approver is the signed-in teacher, read server-side. A plan made here gets its class
    // test queued on approval; if that fails the teacher can still create it from the lesson.
    mutationFn: async (versionId: string) => {
      const plan = await approveLessonPlan(versionId);
      await generateContent(versionId, "class-test").catch(() => undefined);
      return plan;
    },
    onSuccess: (plan) => {
      void queryClient.invalidateQueries({ queryKey: ["plan", plan.id] });
      void queryClient.invalidateQueries({ queryKey: ["content"] });
    },
  });
}

function useClosePlan() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      versionId,
      reason,
    }: {
      reason: string;
      versionId: string;
    }) => closeLessonPlan(versionId, reason),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["plan"] });
      void queryClient.invalidateQueries({ queryKey: ["sessionPlans"] });
      void queryClient.invalidateQueries({ queryKey: ["content"] });
    },
  });
}

export const usePlanGenerator = (initialPlanId?: string) => {
  const activePlanId =
    initialPlanId && initialPlanId !== "new" ? initialPlanId : undefined;

  const {
    data: fetchedPlan,
    isLoading: isFetching,
    isError: loadFailed,
    refetch,
  } = useQuery({
    queryKey: ["plan", activePlanId],
    queryFn: () => latestVersionOf(activePlanId as string),
    enabled: !!activePlanId,
  });
  const generateMutation = useGeneratePlan();
  const approveMutation = useApprovePlan();
  const closeMutation = useClosePlan();

  // Prefer fetched plan (persistent), fallback to just-generated plan (ephemeral before redirect)
  const planData = fetchedPlan || generateMutation.data || null;

  return {
    planData,
    generate: generateMutation.mutate,
    approve: approveMutation.mutate,
    close: closeMutation.mutate,
    isClosing: closeMutation.isPending,
    closeError: closeMutation.error,
    isGenerating: generateMutation.isPending,
    isApproving: approveMutation.isPending,
    isFetching,
    loadFailed,
    reload: refetch,
    generateError: generateMutation.error,
    approveError: approveMutation.error,
  };
};
