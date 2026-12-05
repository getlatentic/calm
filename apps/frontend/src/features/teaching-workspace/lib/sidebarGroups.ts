import type { ClassChat } from "@/features/agent-chat/api/classChats";
import type { NavGroup } from "@/shared/components/workspace/SidebarNav";

import { ADMIN_HOME, ADMIN_PAGES } from "@/features/admin/adminPages";
import { classChatPath, isRowOpen } from "@/features/agent-chat/lib/chatPaths";

import type { TeachingWorkspace } from "../types";

import { formatClassLabel } from "./labels";

const PAGES = [
  { href: "/app/home", label: "Home", under: [] as string[] },
  // The lesson-plan page is where a lesson is planned, so it belongs under Lessons.
  { href: "/app/lessons", label: "Lessons", under: ["/app/lesson-plan"] },
  { href: "/app/learners", label: "Learners", under: [] as string[] },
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

const isUnder = (pathname: string, path: string): boolean =>
  pathname === path || pathname.startsWith(`${path}/`);

const classHeading = (workspace: TeachingWorkspace): string =>
  [workspace.class_name, workspace.subject_name].filter(Boolean).join(" · ");

/** For an admin: the admin home and its tools. */
export function adminGroup(pathname: string): NavGroup {
  const pages = [{ href: ADMIN_HOME, label: "Admin home" }, ...ADMIN_PAGES];
  // The longest matching page is the one open: "/admin/users" is Users, not School setup.
  const open = pages
    .filter((page) => isUnder(pathname, page.href))
    .sort((a, b) => b.href.length - a.href.length)[0];
  return {
    heading: "Administration",
    items: pages.map((page) => ({ label: page.label, href: page.href, active: page === open })),
    folded: true,
  };
}

/** The admin's sidebar when they have no class: the admin pages, open. */
export const adminOnlyGroups = (pathname: string): NavGroup[] => [
  { ...adminGroup(pathname), folded: false },
];

/** This class's pages. In a chat the chat is the row open, not the page its address sits under. */
export function pageGroup(
  workspace: TeachingWorkspace,
  pathname: string,
  inChat: boolean,
  learnerCount: number | undefined,
): NavGroup {
  return {
    heading: classHeading(workspace),
    items: PAGES.map((page) => ({
      label: page.label,
      href: page.href,
      count: page.href.endsWith("/learners") ? learnerCount : undefined,
      active: !inChat && [page.href, ...page.under].some((path) => isUnder(pathname, path)),
    })),
  };
}

/** The class's latest chats; a lesson's row opens the chat about what was talked of last. */
export function chatGroup(chats: ClassChat[], pathname: string): NavGroup | null {
  const recent = chats.slice(0, CHATS_SHOWN);
  if (recent.length === 0) return null;
  return {
    heading: "Chats",
    items: recent.map((chat) => {
      const href = classChatPath(chat.lesson_period_id, chat.about[0]?.type);
      return { label: chat.title, href, active: isRowOpen(pathname, href) };
    }),
  };
}

/** The teacher's other classes; choosing one switches to it and keeps the list page being read. */
export function otherClassesGroup(
  others: TeachingWorkspace[],
  waiting: Record<string, number>,
  pathname: string,
  choose: (workspace: TeachingWorkspace, stayOn: string | undefined) => void,
): NavGroup | null {
  if (others.length === 0) return null;
  return {
    heading: "Other classes",
    items: others.map((workspace) => ({
      label: classHeading(workspace) || formatClassLabel(workspace),
      waiting: waiting[workspace.id] > 0,
      count: waiting[workspace.id] > 0 ? waiting[workspace.id] : undefined,
      onSelect: () =>
        choose(
          workspace,
          LISTS_THAT_FOLLOW_THE_CLASS.find((href) => isUnder(pathname, href)),
        ),
    })),
  };
}

/** Other terms of this class and subject are chosen on the class page, not listed as classes. */
export const otherClasses = (
  workspaces: TeachingWorkspace[],
  current: null | TeachingWorkspace,
): TeachingWorkspace[] =>
  workspaces.filter(
    (workspace) =>
      workspace.class_id !== current?.class_id || workspace.subject_code !== current?.subject_code,
  );
