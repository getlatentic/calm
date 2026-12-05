import { createContext, type ReactNode, useContext } from "react";

import { type TeachingWorkspaceState, useTeachingWorkspaceState } from "../hooks/useTeachingWorkspaceState";

const TeachingWorkspaceContext = createContext<TeachingWorkspaceState | undefined>(undefined);

export function TeachingWorkspaceProvider({ children }: { children: ReactNode }) {
  const value = useTeachingWorkspaceState();
  return <TeachingWorkspaceContext.Provider value={value}>{children}</TeachingWorkspaceContext.Provider>;
}

export function useTeachingWorkspace() {
  const context = useContext(TeachingWorkspaceContext);
  if (context === undefined) {
    throw new Error("useTeachingWorkspace must be used within a TeachingWorkspaceProvider");
  }
  return context;
}
