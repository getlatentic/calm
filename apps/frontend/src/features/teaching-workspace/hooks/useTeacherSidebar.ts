import { useState } from "react";
import { useQuery } from "@tanstack/react-query";

import { useClassChats } from "@/features/agent-chat/hooks/useClassChats";
import { isChatPath } from "@/features/agent-chat/lib/chatPaths";
import { classLearnersQuery } from "@/features/learners/lib/classLearnersQuery";
import type { NavGroup } from "@/shared/components/workspace/SidebarNav";
import { useAuthMe } from "@/shared/hooks/useAuthMe";
import { usePathname, useRouter } from "@/shared/router";

import { useTeachingWorkspace } from "../context/TeachingWorkspaceContext";
import { chooseSidebar } from "../lib/sidebarChoice";
import {
  adminGroup,
  adminOnlyGroups,
  chatGroup,
  otherClasses,
  otherClassesGroup,
  pageGroup,
} from "../lib/sidebarGroups";
import { useLessonScope } from "./useLessonScope";
import { useWaitingByClass } from "./useWaitingByClass";

export type SidebarView =
  | { kind: "empty" }
  | { kind: "admin"; groups: NavGroup[] }
  | { kind: "lesson"; lessonPeriodId: string }
  | { kind: "class"; groups: NavGroup[] };

/** The lesson the teacher was last in; it stays while the next page's lesson is found. */
function useLastLesson(lessonPeriodId: string | null): string | null {
  const [lastLesson, setLastLesson] = useState<string | null>(null);
  if (lessonPeriodId && lessonPeriodId !== lastLesson) setLastLesson(lessonPeriodId);
  return lastLesson;
}

/** The groups of the class sidebar: this class's pages and chats, the other classes, and the admin tools. */
function useClassGroups(isAdmin: boolean, inChat: boolean): NavGroup[] | null {
  const pathname = usePathname();
  const router = useRouter();
  const { workspaces, currentWorkspace, setWorkspace } = useTeachingWorkspace();
  const learners = useQuery(classLearnersQuery(currentWorkspace?.id ?? ""));
  const others = otherClasses(workspaces, currentWorkspace);
  const waiting = useWaitingByClass(others.map((workspace) => workspace.id));
  const chats = useClassChats(currentWorkspace?.id ?? null);
  if (!currentWorkspace) return null;
  return [
    pageGroup(currentWorkspace, pathname, inChat, learners.data?.learners.length),
    chatGroup(chats.data ?? [], pathname),
    otherClassesGroup(others, waiting, pathname, (workspace, stayOn) => {
      setWorkspace(workspace);
      if (stayOn) router.replace(stayOn);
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
  const groups = useClassGroups(isAdmin, inChat);

  const choice = chooseSidebar({
    classesLoading: isLoading,
    hasClass: Boolean(currentWorkspace),
    isAdmin,
    lessonResolving: resolving,
    lessonPeriodId,
    lastLesson,
    inChat,
  });
  if (choice.kind === "admin") return { kind: "admin", groups: adminOnlyGroups(pathname) };
  if (choice.kind !== "class") return choice;
  return groups ? { kind: "class", groups } : { kind: "empty" };
}
