import { useState } from "react";
import { useQuery } from "@tanstack/react-query";

import { useClassChats } from "@/features/agent-chat/hooks/useClassChats";
import { classChatPath, isChatPath, isRowOpen } from "@/features/agent-chat/lib/chatPaths";
import { classLearnersQuery } from "@/features/learners/lib/classLearnersQuery";
import { LessonSidebar } from "@/features/lesson-home/components/LessonSidebar";
import {
  SidebarNav,
  type NavGroup,
} from "@/shared/components/workspace/SidebarNav";
import { ADMIN_HOME, ADMIN_PAGES } from "@/features/admin/adminPages";
import { useAuthMe } from "@/shared/hooks/useAuthMe";
import { usePathname, useRouter } from "@/shared/router";

import { useLessonScope } from "../hooks/useLessonScope";
import { useTeachingWorkspace } from "../context/TeachingWorkspaceContext";
import { useWaitingByClass } from "../hooks/useWaitingByClass";
import { formatClassLabel } from "../lib/labels";

const PAGES = [
  { href: "/app/home", label: "Home", under: [] },
  // The lesson-plan page is where a lesson is planned, so it belongs under Lessons.
  {
    href: "/app/lessons",
    label: "Lessons",
    under: ["/app/lesson-plan"],
  },
  { href: "/app/learners", label: "Learners", under: [] },
];

/** How many of the class's chats the sidebar lists. */
const CHATS_SHOWN = 10;

/** Switching class keeps a teacher on the list page they were reading, now for the new class. */
const LISTS_THAT_FOLLOW_THE_CLASS = [
  "/app/home",
  "/app/lessons",
  "/app/lesson-plan",
  "/app/lesson-preview",
];

/** For an admin: the admin home and its tools, under the classes. */
function adminGroup(pathname: string): NavGroup {
  const pages = [{ href: ADMIN_HOME, label: "Admin home" }, ...ADMIN_PAGES];
  // The longest matching page is the one open: "/admin/users" is Users, not School setup.
  const open = pages
    .filter((page) => pathname === page.href || pathname.startsWith(`${page.href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0];
  return {
    heading: "Administration",
    items: pages.map((page) => ({ label: page.label, href: page.href, active: page === open })),
    folded: true,
  };
}

/**
 * The teacher's sidebar: inside a lesson, the lesson; otherwise this class's pages, then the other
 * classes, and for an admin the admin tools.
 */
export function TeacherSidebar() {
  const pathname = usePathname();
  const { data: actor } = useAuthMe();
  const isAdmin = actor?.role === "admin";
  const router = useRouter();
  const { workspaces, currentWorkspace, setWorkspace, isLoading } =
    useTeachingWorkspace();
  const { lessonPeriodId, resolving } = useLessonScope();
  // Opening a plan or a material, the page's lesson is found a moment later. The sidebar of the
  // lesson the teacher was in stays meanwhile, so it does not vanish and come back.
  const [lastLesson, setLastLesson] = useState<string | null>(null);
  if (lessonPeriodId && lessonPeriodId !== lastLesson)
    setLastLesson(lessonPeriodId);
  const learners = useQuery(classLearnersQuery(currentWorkspace?.id ?? ""));
  // Other terms of this class and subject are chosen on the class page, not listed as classes.
  const others = workspaces.filter(
    (workspace) =>
      workspace.class_id !== currentWorkspace?.class_id ||
      workspace.subject_code !== currentWorkspace?.subject_code,
  );
  const waiting = useWaitingByClass(others.map((workspace) => workspace.id));
  const chats = useClassChats(currentWorkspace?.id ?? null);
  // A chat is the class's conversation: the class stays around it, with the other chats.
  const inChat = isChatPath(pathname);

  if (isLoading) return null;
  if (!currentWorkspace) {
    return isAdmin ? <SidebarNav label="Admin" groups={[{ ...adminGroup(pathname), folded: false }]} /> : null;
  }
  if (resolving && !inChat)
    return lastLesson ? <LessonSidebar lessonPeriodId={lastLesson} /> : null;
  if (lessonPeriodId && !inChat) return <LessonSidebar lessonPeriodId={lessonPeriodId} />;

  const groups: NavGroup[] = [
    {
      heading: [currentWorkspace.class_name, currentWorkspace.subject_name]
        .filter(Boolean)
        .join(" · "),
      items: PAGES.map((page) => ({
        label: page.label,
        href: page.href,
        count: page.href.endsWith("/learners")
          ? learners.data?.learners.length
          : undefined,
        // In a chat, the chat is the row open, not the page its address sits under.
        active:
          !inChat &&
          [page.href, ...page.under].some(
            (path) => pathname === path || pathname.startsWith(`${path}/`),
          ),
      })),
    },
  ];
  const recent = (chats.data ?? []).slice(0, CHATS_SHOWN);
  if (recent.length > 0) {
    groups.push({
      heading: "Chats",
      items: recent.map((chat) => {
        // A lesson's row opens the chat about what was talked of last.
        const href = classChatPath(chat.lesson_period_id, chat.about[0]?.type);
        return { label: chat.title, href, active: isRowOpen(pathname, href) };
      }),
    });
  }
  if (others.length > 0) {
    groups.push({
      heading: "Other classes",
      items: others.map((workspace) => ({
        label:
          [workspace.class_name, workspace.subject_name]
            .filter(Boolean)
            .join(" · ") || formatClassLabel(workspace),
        waiting: waiting[workspace.id] > 0,
        count: waiting[workspace.id] > 0 ? waiting[workspace.id] : undefined,
        onSelect: () => {
          setWorkspace(workspace);
          const list = LISTS_THAT_FOLLOW_THE_CLASS.find(
            (href) => pathname === href || pathname.startsWith(`${href}/`),
          );
          if (list) router.replace(list);
        },
      })),
    });
  }

  if (isAdmin) groups.push(adminGroup(pathname));

  return <SidebarNav label="Class" groups={groups} />;
}
