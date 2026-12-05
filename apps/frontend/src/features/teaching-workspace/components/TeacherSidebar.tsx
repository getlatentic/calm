import { LessonSidebar } from "@/features/lesson-home/components/LessonSidebar";
import { assertNever } from "@/shared/lib/assertNever";
import { SidebarNav } from "@/shared/components/workspace/SidebarNav";

import { useTeacherSidebar } from "../hooks/useTeacherSidebar";

/**
 * The teacher's sidebar: inside a lesson, the lesson; otherwise this class's pages, then the other
 * classes, and for an admin the admin tools.
 */
export function TeacherSidebar() {
  const view = useTeacherSidebar();
  switch (view.kind) {
    case "empty":
      return null;
    case "admin":
      return <SidebarNav label="Admin" groups={view.groups} />;
    case "lesson":
      return <LessonSidebar lessonPeriodId={view.lessonPeriodId} />;
    case "class":
      return <SidebarNav label="Class" groups={view.groups} />;
    default:
      return assertNever(view);
  }
}
