import { LessonSidebar } from "@/features/lesson-home/components/LessonSidebar";
import { SidebarNav, type SidebarGroup } from "@/shared/components/workspace/SidebarNav";
import { usePathname, useRouter } from "@/shared/router";

import { useLessonScope } from "../hooks/useLessonScope";
import { useTeachingWorkspace } from "../context/TeachingWorkspaceContext";
import { formatClassLabel } from "../lib/labels";

const PAGES = [
  { href: "/research/teacher/lesson-plan", label: "Lessons" },
  { href: "/research/teacher/lesson-preview", label: "Lesson preview" },
  { href: "/research/teacher/learners", label: "Learners" },
];

/** Switching class keeps a teacher on the list page they were reading, now for the new class. */
const LISTS_THAT_FOLLOW_THE_CLASS = PAGES.slice(0, 2).map((page) => page.href);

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
        ...page,
        active: pathname === page.href || pathname.startsWith(`${page.href}/`),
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
          const list = LISTS_THAT_FOLLOW_THE_CLASS.find((href) => pathname.startsWith(href));
          if (list) router.replace(list);
        },
      })),
    });
  }

  return <SidebarNav label="Class" groups={groups} />;
}
