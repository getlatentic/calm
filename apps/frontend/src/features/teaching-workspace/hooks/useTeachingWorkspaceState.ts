import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";

import { apiFetch } from "@/shared/api/client";
import { useAuthMe } from "@/shared/hooks/useAuthMe";
import { firstText } from "@/shared/lib/firstText";

import type { TeachingWorkspace } from "../types";

import { currentWorkspaceOf, type PickedWorkspace, selectedWorkspaceId } from "../lib/currentWorkspace";
import { readLastWorkspace, rememberWorkspace } from "../lib/lastClass";

export type TeachingWorkspaceState = {
  currentWorkspace: null | TeachingWorkspace;
  isLoading: boolean;
  setWorkspace: (workspace: Pick<TeachingWorkspace, "id">) => void;
  teacherId: null | string;
  workspaces: TeachingWorkspace[];
};

/** The signed-in person's classes and the one open: the one they picked, else the one they last used, else the primary class. */
export function useTeachingWorkspaceState(): TeachingWorkspaceState {
  const me = useAuthMe();
  const userId = me.data?.teacher_id ?? null;
  const [picked, setPicked] = useState<null | PickedWorkspace>(null);
  const lastUsed = useMemo(() => readLastWorkspace(userId), [userId]);
  const selectedId = selectedWorkspaceId(picked, userId, lastUsed);

  const { data: workspaces = [], isLoading } = useQuery({
    queryKey: ["teaching", "workspaces", userId],
    queryFn: () => apiFetch<TeachingWorkspace[]>("/teaching/workspaces"),
    enabled: Boolean(userId),
  });

  const currentWorkspace = useMemo(() => currentWorkspaceOf(workspaces, selectedId), [selectedId, workspaces]);

  const setWorkspace = (workspace: Pick<TeachingWorkspace, "id">) => {
    if (!userId) {
      return;
    }
    setPicked({ userId, workspaceId: workspace.id });
    rememberWorkspace(userId, workspace.id);
  };

  return {
    workspaces,
    currentWorkspace,
    teacherId: firstText(currentWorkspace?.teacher_id) ?? null,
    setWorkspace,
    isLoading: isLoading || me.isPending,
  };
}
