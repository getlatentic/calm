import { LessonSidebar } from "@/features/lesson-home/components/LessonSidebar";
import { SidebarNav, type SidebarGroup } from "@/shared/components/workspace/SidebarNav";
import { usePathname, useRouter } from "@/shared/router";

import { useLessonScope } from "../hooks/useLessonScope";
import { useTeachingWorkspace } from "../context/TeachingWorkspaceContext";
import { formatClassLabel } from "../lib/labels";

const PAGES = [
  // The lesson-plan page is where a lesson is planned, so it belongs under Lessons.
  { href: "/research/teacher/lessons", label: "Lessons", under: ["/research/teacher/lesson-plan"] },
  { href: "/research/teacher/experiment-plans", label: "Lessons to prepare", under: [] },
  { href: "/research/teacher/lesson-preview", label: "Lesson preview", under: [] },
  { href: "/research/teacher/learners", label: "Learners", under: [] },
];

/** Switching class keeps a teacher on the list page they were reading, now for the new class. */
const LISTS_THAT_FOLLOW_THE_CLASS = ["/research/teacher/lessons", "/research/teacher/lesson-plan", "/research/teacher/lesson-preview"];

/** The teacher's sidebar: inside a lesson, the lesson; otherwise this class's pages, then the other classes. */
export function TeacherSidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const { workspaces, currentWorkspace, setWorkspace, isLoading } = useTeachingWorkspace();
  const { lessonPeriodId, resolving } = useLessonScope();

  if (isLoading || !currentWorkspace || resolving) return null;
  if (lessonPeriodId) return <LessonSidebar lessonPeriodId={lessonPeriodId} />;

  const groups: SidebarGroup[] = [
    {
      heading: formatClassLabel(currentWorkspace),
      items: PAGES.map((page) => ({
        label: page.label,
        href: page.href,
        active: [page.href, ...page.under].some((path) => pathname === path || pathname.startsWith(`${path}/`)),
      })),
    },
  ];
  const others = workspaces.filter((workspace) => workspace.id !== currentWorkspace.id);
  if (others.length > 0) {
    groups.push({
      heading: "Other classes",
      items: others.map((workspace) => ({
        label: formatClassLabel(workspace),
        onSelect: () => {
          setWorkspace(workspace);
          const list = LISTS_THAT_FOLLOW_THE_CLASS.find((href) => pathname === href || pathname.startsWith(`${href}/`));
          if (list) router.replace(list);
        },
      })),
    });
  }

  return <SidebarNav label="Class" groups={groups} />;
}
