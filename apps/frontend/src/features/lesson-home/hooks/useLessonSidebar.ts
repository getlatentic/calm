import { useTeachingWorkspace } from "@/features/teaching-workspace/context/TeachingWorkspaceContext";
import { usePathname } from "@/shared/router";

import { lessonSidebarGroups } from "../lib/lessonSidebar";
import { sidebarClassLabel } from "../lib/sidebarClassLabel";
import { useCreationsInProgress } from "./useCreationsInProgress";
import { useLessonHome } from "./useLessonHome";

/** What a lesson's sidebar shows: the way back, the lesson's name, and its plan and materials, once they are known. */
export function useLessonSidebar(lessonPeriodId: string) {
  const pathname = usePathname();
  const { currentWorkspace } = useTeachingWorkspace();
  const home = useLessonHome(lessonPeriodId);
  const working = new Set(
    useCreationsInProgress(home.planVersionId)
      .filter((creation) => creation.running)
      .map((creation) => creation.info.type),
  );
  const lessonHome = `/app/lessons/${lessonPeriodId}`;
  return {
    lessonHome,
    classLabel: sidebarClassLabel(currentWorkspace),
    title: home.lesson?.title ?? "Lesson",
    isOnHome: pathname === lessonHome,
    groups: home.isLoading ? null : lessonSidebarGroups(lessonHome, home.rows, pathname, working),
  };
}
