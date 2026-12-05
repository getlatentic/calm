import { useQuery } from "@tanstack/react-query";

import { useClassContentTypes, useLessonContent } from "@/features/content/hooks/useContent";
import { useSessionPlans } from "@/features/lesson-plan/hooks/useSessionPlans";
import { approvedVersionOf } from "@/features/agent-chat/lib/materialSource";

import { makePlanPath } from "@/features/lesson-plan/lib/planPaths";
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
    planVersionId,
    planState: planStateOf(planVersionId, live !== undefined),
    madeFrom: planVersionId ?? live?.version_id ?? null,
    isLoading: plans.isLoading,
    hasLive: live !== undefined,
  };
}

/** The materials a lesson has now, made from its approved plan. */
export function useLessonMaterials(lessonId: string) {
  const plan = useLivePlan(lessonId);
  const made = useLessonContent(plan.madeFrom);
  const types = useClassContentTypes();
  const materials = materialsOf(made.data ?? [], typeLabeller(types.data));
  return {
    materials,
    planState: plan.planState,
    /** What the lesson can have and has not. */
    toMake: toMake(plan.planState, types.data ?? [], materials, makePlanPath(lessonId)),
    planVersionId: plan.planVersionId,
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
