import { useQuery } from "@tanstack/react-query";

import { useClassContentTypes, useLessonContent } from "@/features/content/hooks/useContent";
import { useSessionPlans } from "@/features/lesson-plan/hooks/useSessionPlans";
import { approvedVersionOf } from "@/features/agent-chat/lib/materialSource";

import { getVersions, versionsKey } from "../api/versions";
import { materialsOf } from "../lib/materials";

/** The materials a lesson has now, made from its approved plan. */
export function useLessonMaterials(lessonId: string) {
  const plans = useSessionPlans(lessonId);
  const planVersionId = approvedVersionOf(plans.data ?? []);
  const made = useLessonContent(planVersionId);
  const types = useClassContentTypes();
  const labelOf = (type: string) => types.data?.find((info) => info.type === type)?.label ?? type;
  return {
    materials: materialsOf(made.data ?? [], labelOf),
    planVersionId,
    isLoading: plans.isLoading || (planVersionId !== null && made.isLoading),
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
