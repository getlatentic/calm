import { useQuery } from "@tanstack/react-query";

import { useContent } from "@/features/content/hooks/useContent";
import {
  latestVersionOf,
  type PlanGenerationResponse,
} from "@/features/lesson-plan/hooks/usePlanGenerator";
import { getPackArtefact } from "@/features/pack-review/api/packReview";
import { apiFetch } from "@/shared/api/client";
import { usePathname } from "@/shared/router";

import { type LessonRoute, lessonRouteOf } from "../lib/lessonRoute";
import { lessonScope, type LessonScope, routeIds, versionIdFor } from "../lib/lessonScope";

/** The lookups that find a page's lesson: its content or pack, then the plan or plan version. */
function useLessonLookups(route: LessonRoute | null) {
  const { planId, contentId, artefactId } = routeIds(route);
  const content = useContent(contentId);
  const pack = useQuery({
    queryKey: ["packArtefact", artefactId],
    queryFn: () => getPackArtefact(artefactId),
    enabled: route?.kind === "pack",
    retry: false,
  });
  const versionId = versionIdFor(route, {
    packVersionId: pack.data?.plan_version_id,
    contentVersionId: content.data?.plan_version_id,
  });
  const plan = useQuery({
    queryKey: ["plan", planId],
    queryFn: () => latestVersionOf(planId),
    enabled: Boolean(planId),
    retry: false,
  });
  const version = useQuery({
    queryKey: ["planVersion", versionId],
    queryFn: () =>
      apiFetch<PlanGenerationResponse>(
        `/artefacts/lesson-plans/${encodeURIComponent(versionId)}`,
      ),
    enabled: Boolean(versionId),
    retry: false,
  });
  return { content, pack, plan, version };
}

/**
 * The lesson the teacher is in, found from the page's address, or null outside a lesson. While the
 * page's lesson is still being found, `resolving` holds, so the sidebar does not show the class first.
 */
export function useLessonScope(): LessonScope {
  const route = lessonRouteOf(usePathname());
  const { content, pack, plan, version } = useLessonLookups(route);
  return lessonScope(route, {
    planLessonId: plan.data?.session_id,
    versionLessonId: version.data?.session_id,
    loading: content.isLoading || pack.isLoading || plan.isLoading || version.isLoading,
  });
}
