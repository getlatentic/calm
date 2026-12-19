import { BookOpenIcon, HouseIcon, UsersIcon } from "lucide-react";

import type { RecentChatRow } from "@/features/class-home/lib/recentChatRows";
import type { WeekRow } from "@/features/class-landing/lib/weeks";
import type { NavGroup, NavItem } from "@/shared/components/workspace/SidebarNav";

import { ADMIN_HOME, ADMIN_PAGES } from "@/features/admin/adminPages";
import { lessonChatsPath } from "@/features/agent-chat/lib/chatPaths";
import { bareLessonId } from "@/features/lesson-plan/lib/planSourceFile";

import type { TeachingWorkspace } from "../types";

import { formatClassLabel } from "./labels";
import { isSidebarList, SIDEBAR_LISTS, type SidebarList } from "./sidebarList";

const PAGES = [
  { href: "/app/chat", label: "Home", icon: HouseIcon, under: [] as string[] },
  // The lesson-plan page is where a lesson is planned, so it belongs under Lessons.
  { href: "/app/lessons", label: "Lessons", icon: BookOpenIcon, under: ["/app/lesson-plan"] },
  { href: "/app/learners", label: "Learners", icon: UsersIcon, under: [] as string[] },
];

/** Switching class keeps a teacher on the list page they were reading, now for the new class. */
const LISTS_THAT_FOLLOW_THE_CLASS = ["/app/chat", "/app/lessons", "/app/lesson-plan", "/app/lesson-preview"];

const isUnder = (pathname: string, path: string): boolean => pathname === path || pathname.startsWith(`${path}/`);

const classHeading = (workspace: TeachingWorkspace): string =>
  [workspace.class_name, workspace.subject_name].filter(Boolean).join(" · ");

/** For an admin: the admin home and its tools. */
export function adminGroup(pathname: string): NavGroup {
  const pages = [{ href: ADMIN_HOME, label: "Admin home" }, ...ADMIN_PAGES];
  // The longest matching page is the one open: "/admin/users" is Users, not School setup.
  const open = pages.filter((page) => isUnder(pathname, page.href)).sort((a, b) => b.href.length - a.href.length)[0];
  return {
    heading: "Administration",
    items: pages.map((page) => ({ label: page.label, href: page.href, active: page === open })),
    folded: true,
  };
}

/** The admin's sidebar when they have no class: the admin pages, open. */
export const adminOnlyGroups = (pathname: string): NavGroup[] => [{ ...adminGroup(pathname), folded: false }];

/** This class's pages. In a chat the chat is the row open, not the page its address sits under. */
export function pageGroup(pathname: string, inChat: boolean, learnerCount: number | undefined): NavGroup {
  return {
    items: PAGES.map((page) => ({
      label: page.label,
      href: page.href,
      icon: page.icon,
      count: page.href.endsWith("/learners") ? learnerCount : undefined,
      active: !inChat && [page.href, ...page.under].some((path) => isUnder(pathname, path)),
    })),
  };
}

const NO_CHATS: NavItem = { label: "No chats yet", disabled: true };

function chatItems(rows: RecentChatRow[], pathname: string): NavItem[] {
  if (rows.length === 0) {
    return [NO_CHATS];
  }
  return rows.map((row) => ({ label: `${row.title} · ${row.lesson}`, href: row.href, active: pathname === row.href }));
}

/**
 * What lists under the pages is a choice: the teacher's latest chats, each opening that chat and
 * naming its lesson since chats are often named alike, or a week's lessons. This group holds the
 * choice, and the chats when they are the one chosen; the open chat is marked.
 */
export function listGroup(
  list: SidebarList,
  choose: (list: SidebarList) => void,
  rows: RecentChatRow[],
  pathname: string,
): NavGroup {
  return {
    switcher: {
      label: "List",
      options: SIDEBAR_LISTS,
      value: list,
      onChange: (value) => {
        if (isSidebarList(value)) {
          choose(value);
        }
      },
    },
    items: list === "chats" ? chatItems(rows, pathname) : [],
  };
}

const sameLesson = (a: string, b: null | string): boolean => b !== null && bareLessonId(a) === bareLessonId(b);

/** Which week the sidebar lists: the open lesson's, the one chosen on Home, or the current one. */
export type WeekFocus = { chosenWeek: null | string; inChat: boolean; lessonPeriodId: null | string };

/** The open lesson's week, else the week chosen on Home, else the current week, else the first. */
const weekShown = (weeks: WeekRow[], focus: WeekFocus): undefined | WeekRow =>
  weeks.find((week) => week.lessons.some((lesson) => sameLesson(lesson.id, focus.lessonPeriodId))) ??
  weeks.find((week) => String(week.number) === focus.chosenWeek) ??
  weeks.find((week) => week.current) ??
  weeks.at(0);

/** The lessons of one week, each opening its chat; in a lesson's chat that lesson is the row open. */
export function weekGroup(weeks: WeekRow[], focus: WeekFocus): NavGroup | null {
  const { lessonPeriodId, inChat } = focus;
  const week = weekShown(weeks, focus);
  if (!week || week.lessons.length === 0) {
    return null;
  }
  return {
    heading: week.current ? "This week" : `Week ${week.number}`,
    items: week.lessons.map((lesson) => ({
      label: lesson.title,
      href: lessonChatsPath(lesson.id),
      active: inChat && sameLesson(lesson.id, lessonPeriodId),
    })),
  };
}

/** The teacher's other classes; choosing one switches to it and keeps the list page being read. */
export function otherClassesGroup(
  others: TeachingWorkspace[],
  waiting: Record<string, number>,
  pathname: string,
  choose: (workspace: TeachingWorkspace, stayOn: string | undefined) => void,
): NavGroup | null {
  if (others.length === 0) {
    return null;
  }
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
export const otherClasses = (workspaces: TeachingWorkspace[], current: null | TeachingWorkspace): TeachingWorkspace[] =>
  workspaces.filter(
    (workspace) => workspace.class_id !== current?.class_id || workspace.subject_code !== current?.subject_code,
  );
