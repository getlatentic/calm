import { LessonSidebar } from "@/features/lesson-home/components/LessonSidebar";
import { SidebarNav } from "@/shared/components/workspace/SidebarNav";
import { assertNever } from "@/shared/lib/assertNever";

import { useTeacherSidebar } from "../hooks/useTeacherSidebar";

/**
 * The teacher's sidebar: inside a lesson, the lesson; otherwise this class's pages, then the other
 * classes, and for an admin the admin tools.
 */
export function TeacherSidebar() {
  const view = useTeacherSidebar();
  switch (view.kind) {
    case "admin":
      return <SidebarNav groups={view.groups} label="Admin" />;
    case "class":
      return <SidebarNav groups={view.groups} label="Class" />;
    case "empty":
      return null;
    case "lesson":
      return <LessonSidebar lessonPeriodId={view.lessonPeriodId} />;
    default:
      return assertNever(view);
  }
}
