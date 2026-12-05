import type { ReactNode } from "react";

import { Navigate } from "react-router";

import { useTeachingWorkspace } from "@/features/teaching-workspace/context/TeachingWorkspaceContext";
import { useAuthMe } from "@/shared/hooks/useAuthMe";
import { usePathname } from "@/shared/router";

import { CLASS_SETUP_PATH } from "./ClassSetupPage";

const OPEN_WITHOUT_A_CLASS = [CLASS_SETUP_PATH, "/app/settings"];

/** Sends a teacher who teaches no class yet to set one up, before any class page. */
export function NeedsAClass({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { data: actor } = useAuthMe();
  const { workspaces, isLoading } = useTeachingWorkspace();
  const teaches = actor?.role === "teacher" || actor?.role === "admin";
  const teachesNothing = teaches && !isLoading && workspaces.length === 0;
  if (teachesNothing && !OPEN_WITHOUT_A_CLASS.includes(pathname)) {
    return <Navigate replace to={CLASS_SETUP_PATH} />;
  }
  return <>{children}</>;
}
