import type { LessonRoute } from "./lessonRoute";

/** The ids an address carries, each empty when the address is not of that kind. */
export function routeIds(route: LessonRoute | null) {
  return {
    planId: route?.kind === "plan" ? route.planId : "",
    contentId: route?.kind === "content" ? route.contentId : "",
    artefactId: route?.kind === "pack" ? route.artefactId : "",
  };
}

type FoundVersions = { contentVersionId: string | undefined; packVersionId: string | undefined };

/** The plan version a page belongs to: named in the address, or the one its pack or content points to. */
export function versionIdFor(route: LessonRoute | null, found: FoundVersions): string {
  if (route?.kind === "diagnostic") {
    return route.planVersionId;
  }
  if (route?.kind === "pack") {
    return found.packVersionId ?? "";
  }
  return found.contentVersionId ?? "";
}

export type LessonScope = { lessonPeriodId: null | string; resolving: boolean };

type FoundLessons = { loading: boolean; planLessonId: string | undefined; versionLessonId: string | undefined };

/** The lesson the page is in: named in the address, or the one its plan or plan version belongs to. */
export function lessonScope(route: LessonRoute | null, found: FoundLessons): LessonScope {
  if (route?.kind === "lesson") {
    return { lessonPeriodId: route.lessonPeriodId, resolving: false };
  }
  const lessonPeriodId = (route?.kind === "plan" ? found.planLessonId : found.versionLessonId) ?? null;
  return { lessonPeriodId, resolving: lessonPeriodId === null && found.loading };
}
