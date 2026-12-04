import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/shared/api/client";
import { useAuthMe } from "@/shared/hooks/useAuthMe";
import type { TeachingWorkspace } from "@/features/teaching-workspace/types";
import { readLastWorkspace, rememberWorkspace } from "../lib/lastClass";

interface TeachingWorkspaceContextType {
  workspaces: TeachingWorkspace[];
  currentWorkspace: TeachingWorkspace | null;
  teacherId: string | null;
  setWorkspace: (workspace: Pick<TeachingWorkspace, "id">) => void;
  isLoading: boolean;
}

const TeachingWorkspaceContext = createContext<
  TeachingWorkspaceContextType | undefined
>(undefined);

/** The class a signed-in person picked in this tab, and who picked it. */
interface Picked {
  userId: string;
  workspaceId: string;
}

export function TeachingWorkspaceProvider({
  children,
}: {
  children: ReactNode;
}) {
  const me = useAuthMe();
  const userId = me.data?.teacher_id ?? null;
  const [picked, setPicked] = useState<Picked | null>(null);

  // Open into the class this person picked, else the one they last used; the primary class
  // when there is none.
  const lastUsed = useMemo(() => readLastWorkspace(userId), [userId]);
  const selectedWorkspaceId =
    picked && picked.userId === userId ? picked.workspaceId : lastUsed;

  const { data: workspaces = [], isLoading } = useQuery({
    queryKey: ["teaching", "workspaces", userId],
    queryFn: () => apiFetch<TeachingWorkspace[]>("/teaching/workspaces"),
    enabled: Boolean(userId),
  });

  const currentWorkspace = useMemo(
    () =>
      workspaces.find((workspace) => workspace.id === selectedWorkspaceId) ||
      workspaces.find((workspace) => workspace.is_primary) ||
      workspaces[0] ||
      null,
    [selectedWorkspaceId, workspaces],
  );

  const teacherId = currentWorkspace?.teacher_id || null;

  const setWorkspace = (workspace: Pick<TeachingWorkspace, "id">) => {
    if (!userId) return;
    setPicked({ userId, workspaceId: workspace.id });
    rememberWorkspace(userId, workspace.id);
  };

  return (
    <TeachingWorkspaceContext.Provider
      value={{
        workspaces,
        currentWorkspace,
        teacherId,
        setWorkspace,
        isLoading: isLoading || me.isPending,
      }}
    >
      {children}
    </TeachingWorkspaceContext.Provider>
  );
}

export function useTeachingWorkspace() {
  const context = useContext(TeachingWorkspaceContext);
  if (context === undefined) {
    throw new Error(
      "useTeachingWorkspace must be used within a TeachingWorkspaceProvider",
    );
  }
  return context;
}
