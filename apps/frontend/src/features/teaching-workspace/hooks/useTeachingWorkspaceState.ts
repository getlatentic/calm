import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";

import { apiFetch } from "@/shared/api/client";
import { useAuthMe } from "@/shared/hooks/useAuthMe";

import { currentWorkspaceOf, selectedWorkspaceId, type PickedWorkspace } from "../lib/currentWorkspace";
import { readLastWorkspace, rememberWorkspace } from "../lib/lastClass";
import type { TeachingWorkspace } from "../types";

export type TeachingWorkspaceState = {
  workspaces: TeachingWorkspace[];
  currentWorkspace: TeachingWorkspace | null;
  teacherId: string | null;
  setWorkspace: (workspace: Pick<TeachingWorkspace, "id">) => void;
  isLoading: boolean;
}

/** The signed-in person's classes and the one open: the one they picked, else the one they last used, else the primary class. */
export function useTeachingWorkspaceState(): TeachingWorkspaceState {
  const me = useAuthMe();
  const userId = me.data?.teacher_id ?? null;
  const [picked, setPicked] = useState<PickedWorkspace | null>(null);
  const lastUsed = useMemo(() => readLastWorkspace(userId), [userId]);
  const selectedId = selectedWorkspaceId(picked, userId, lastUsed);

  const { data: workspaces = [], isLoading } = useQuery({
    queryKey: ["teaching", "workspaces", userId],
    queryFn: () => apiFetch<TeachingWorkspace[]>("/teaching/workspaces"),
    enabled: Boolean(userId),
  });

  const currentWorkspace = useMemo(() => currentWorkspaceOf(workspaces, selectedId), [selectedId, workspaces]);

  const setWorkspace = (workspace: Pick<TeachingWorkspace, "id">) => {
    if (!userId) return;
    setPicked({ userId, workspaceId: workspace.id });
    rememberWorkspace(userId, workspace.id);
  };

  return {
    workspaces,
    currentWorkspace,
    teacherId: currentWorkspace?.teacher_id || null,
    setWorkspace,
    isLoading: isLoading || me.isPending,
  };
}
