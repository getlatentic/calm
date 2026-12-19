import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import type { NavGroup } from "@/shared/components/workspace/SidebarNav";

import { isChatPath } from "@/features/agent-chat/lib/chatPaths";
import { useRecentChats } from "@/features/class-home/hooks/useRecentChats";
import { WEEK_PARAM } from "@/features/class-home/lib/focusWeek";
import { weekRows } from "@/features/class-landing/lib/weeks";
import { useSchemeOfWork } from "@/features/curriculum/hooks/useSchemeOfWork";
import { classLearnersQuery } from "@/features/learners/lib/classLearnersQuery";
import { useAuthMe } from "@/shared/hooks/useAuthMe";
import { usePathname, useRouter, useSearchParams } from "@/shared/router";

import { useTeachingWorkspace } from "../context/TeachingWorkspaceContext";
import { chooseSidebar } from "../lib/sidebarChoice";
import {
  adminGroup,
  adminOnlyGroups,
  listGroup,
  otherClasses,
  otherClassesGroup,
  pageGroup,
  weekGroup,
} from "../lib/sidebarGroups";
import { useLessonScope } from "./useLessonScope";
import { useSidebarList } from "./useSidebarList";
import { useWaitingByClass } from "./useWaitingByClass";

export type SidebarView =
  | { groups: NavGroup[]; kind: "admin" }
  | { groups: NavGroup[]; kind: "class" }
  | { kind: "empty" }
  | { kind: "lesson"; lessonPeriodId: string };

/** How many recent chats the sidebar lists. */
const SIDEBAR_CHATS = 12;

/** The lesson the teacher was last in; it stays while the next page's lesson is found. */
function useLastLesson(lessonPeriodId: null | string): null | string {
  const [lastLesson, setLastLesson] = useState<null | string>(null);
  if (lessonPeriodId && lessonPeriodId !== lastLesson) {
    setLastLesson(lessonPeriodId);
  }
  return lastLesson;
}

/** The groups of the class sidebar: this class's pages, a week's lessons, the other classes, and the admin tools. */
function useClassGroups(isAdmin: boolean, inChat: boolean, lessonPeriodId: null | string): NavGroup[] | null {
  const pathname = usePathname();
  const router = useRouter();
  const { workspaces, currentWorkspace, setWorkspace } = useTeachingWorkspace();
  const learners = useQuery(classLearnersQuery(currentWorkspace?.id ?? ""));
  const others = otherClasses(workspaces, currentWorkspace);
  const waiting = useWaitingByClass(others.map((workspace) => workspace.id));
  const scheme = useSchemeOfWork(currentWorkspace?.term_class_subject_id);
  const recentChats = useRecentChats(SIDEBAR_CHATS);
  const [list, chooseList] = useSidebarList();
  const chosenWeek = useSearchParams().get(WEEK_PARAM);
  if (!currentWorkspace) {
    return null;
  }
  return [
    pageGroup(pathname, inChat, learners.data?.learners.length),
    listGroup(list, chooseList, recentChats, pathname),
    list === "lessons" ? weekGroup(weekRows(scheme.data), { lessonPeriodId, inChat, chosenWeek }) : null,
    otherClassesGroup(others, waiting, pathname, (workspace, stayOn) => {
      setWorkspace(workspace);
      if (stayOn) {
        router.replace(stayOn);
      }
    }),
    isAdmin ? adminGroup(pathname) : null,
  ].filter((group): group is NavGroup => group !== null);
}

/** What the teacher's sidebar shows: which sidebar, and the rows of the ones that list pages. */
export function useTeacherSidebar(): SidebarView {
  const pathname = usePathname();
  const { data: actor } = useAuthMe();
  const { currentWorkspace, isLoading } = useTeachingWorkspace();
  const { lessonPeriodId, resolving } = useLessonScope();
  const lastLesson = useLastLesson(lessonPeriodId);
  const isAdmin = actor?.role === "admin";
  const inChat = isChatPath(pathname);
  const groups = useClassGroups(isAdmin, inChat, lessonPeriodId);

  const choice = chooseSidebar({
    classesLoading: isLoading,
    hasClass: Boolean(currentWorkspace),
    isAdmin,
    lessonResolving: resolving,
    lessonPeriodId,
    lastLesson,
    inChat,
  });
  if (choice.kind === "admin") {
    return { kind: "admin", groups: adminOnlyGroups(pathname) };
  }
  if (choice.kind !== "class") {
    return choice;
  }
  return groups ? { kind: "class", groups } : { kind: "empty" };
}
