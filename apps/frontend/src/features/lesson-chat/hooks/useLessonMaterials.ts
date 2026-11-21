import { useQuery } from "@tanstack/react-query";

import { useClassContentTypes, useLessonContent } from "@/features/content/hooks/useContent";
import { useSessionPlans } from "@/features/lesson-plan/hooks/useSessionPlans";
import { approvedVersionOf } from "@/features/agent-chat/lib/materialSource";

import { getVersions, versionsKey } from "../api/versions";
import { materialsOf } from "../lib/materials";
import { makePlanPath } from "@/features/lesson-plan/lib/planPaths";

import { toMake, type PlanState } from "../lib/notMade";

/** The materials a lesson has now, made from its approved plan. */
export function useLessonMaterials(lessonId: string) {
  const plans = useSessionPlans(lessonId);
  const planVersionId = approvedVersionOf(plans.data ?? []);
  // A plan waiting for review is shown too, so it can be read and approved here.
  const live = (plans.data ?? []).find((plan) => plan.status === "draft" || plan.status === "approved");
  const planState: PlanState = planVersionId ? "approved" : live ? "draft" : "none";
  const made = useLessonContent(planVersionId ?? live?.version_id ?? null);
  const types = useClassContentTypes();
  const labelOf = (type: string) => types.data?.find((info) => info.type === type)?.label ?? type;
  const materials = materialsOf(made.data ?? [], labelOf);
  return {
    materials,
    planState,
    /** What the lesson can have and has not. */
    toMake: toMake(planState, types.data ?? [], materials, makePlanPath(lessonId)),
    planVersionId,
    isLoading: plans.isLoading || (live !== undefined && made.isLoading),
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
