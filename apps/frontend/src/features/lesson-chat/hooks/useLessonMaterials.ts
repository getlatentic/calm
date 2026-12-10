import { useQuery } from "@tanstack/react-query";

import { approvedVersionOf } from "@/features/agent-chat/lib/materialSource";
import { useClassContentTypes, useLessonContent } from "@/features/content/hooks/useContent";
import { useSessionPlans } from "@/features/lesson-plan/hooks/useSessionPlans";

import { getVersions, versionsKey } from "../api/versions";
import { materialsOf, typeLabeller } from "../lib/materials";
import { toMake } from "../lib/notMade";
import { planStateOf } from "../lib/planStateOf";

/** The lesson's plan: the version its materials are made from, and whether one is approved or waits. */
function useLivePlan(lessonId: string) {
  const plans = useSessionPlans(lessonId);
  const planVersionId = approvedVersionOf(plans.data ?? []);
  // A plan waiting for review is shown too, so it can be read and approved here.
  const live = (plans.data ?? []).find((plan) => plan.status === "draft" || plan.status === "approved");
  return {
    planState: planStateOf(planVersionId, live !== undefined),
    madeFrom: planVersionId ?? live?.version_id ?? null,
    isLoading: plans.isLoading,
    hasLive: live !== undefined,
  };
}

/** The materials a lesson has now, made from its current plan: the approved one, else the draft. */
export function useLessonMaterials(lessonId: string) {
  const plan = useLivePlan(lessonId);
  const made = useLessonContent(plan.madeFrom);
  const types = useClassContentTypes();
  const materials = materialsOf(made.data ?? [], typeLabeller(types.data));
  return {
    materials,
    /** What the lesson can have and has not. */
    toMake: toMake(plan.planState, types.data ?? [], materials),
    isLoading: plan.isLoading || (plan.hasLive && made.isLoading),
  };
}

/** Every version of one material, read when the pane opens it. */
export function useVersions(contentId: string, enabled: boolean) {
  return useQuery({
    queryKey: versionsKey(contentId),
    queryFn: () => getVersions(contentId),
    enabled,
  });
}
