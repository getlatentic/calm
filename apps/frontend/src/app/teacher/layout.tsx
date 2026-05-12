"use client";

import { useState, useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  TeachingWorkspaceProvider,
  useTeachingWorkspace,
} from "@/features/teaching-workspace/context/TeachingWorkspaceContext";
import { getAuthCode } from "@/features/teaching-workspace/lib/auth";
import { formatTeachingWorkspaceLabel } from "@/features/teaching-workspace/lib/labels";

function WorkspaceSelector() {
  const pathname = usePathname();
  const router = useRouter();
  const { workspaces, currentWorkspace, setWorkspace, isLoading } =
    useTeachingWorkspace();

  if (isLoading) return null;
  if (workspaces.length === 0) {
    return (
      <div className="text-xs font-medium text-muted-foreground">
        No canonical teacher workspace available.
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2 text-sm">
      <span className="text-muted-foreground">Workspace:</span>
      <select
        className="bg-accent-soft/50 border-input rounded-md px-2 py-1 text-ink"
        value={currentWorkspace?.id || ""}
        onChange={(e) => {
          const ws = workspaces.find((w) => w.id === e.target.value);
          if (!ws) return;

          setWorkspace(ws);

          if (pathname.startsWith("/teacher/lesson-plan")) {
            router.replace("/teacher/lesson-plan");
            return;
          }
          if (pathname.startsWith("/teacher/lesson-preview")) {
            router.replace("/teacher/lesson-preview");
          }
        }}
      >
        {workspaces.map((ws) => (
          <option key={ws.id} value={ws.id}>
            {formatTeachingWorkspaceLabel(ws)}
          </option>
        ))}
      </select>
    </div>
  );
}

function TeacherToolbar() {
  const { currentWorkspace, isLoading, workspaces } = useTeachingWorkspace();

  if (isLoading) return null;
  if (!currentWorkspace && workspaces.length === 0) {
    return (
      <div className="bg-surface border-b border-line px-6 py-2 flex items-center justify-end">
        <WorkspaceSelector />
      </div>
    );
  }
  if (!currentWorkspace) return null;

  return (
    <div className="bg-surface border-b border-line px-6 py-2 flex items-center justify-end">
      <WorkspaceSelector />
    </div>
  );
}

function TeacherAuthGuard({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [isChecking, setIsChecking] = useState(true);
  const [isAuthorized, setIsAuthorized] = useState(false);

  const isLoginPage = pathname === "/teacher/login";

  useEffect(() => {
    // Only run on client
    if (isLoginPage) {
      setIsAuthorized(true);
      setIsChecking(false);
      return;
    }

    const code = getAuthCode();
    if (!code) {
      router.replace("/teacher/login");
      setIsAuthorized(false);
    } else {
      setIsAuthorized(true);
    }
    setIsChecking(false);
  }, [isLoginPage, router]);

  // If on login page, render immediately to avoid flash or blocking
  if (isLoginPage) {
    return (
      <main className="flex-1 p-6 max-w-7xl mx-auto w-full">{children}</main>
    );
  }

  // Show nothing while checking auth (client-side only)
  if (isChecking || !isAuthorized) {
    return null;
  }

  return (
    <>
      {pathname !== "/teacher/login" && <TeacherToolbar />}
      <main
        className={`flex-1 w-full ${
          pathname?.includes("/lesson-plan") ? "" : "p-6 max-w-7xl mx-auto"
        }`}
      >
        {children}
      </main>
    </>
  );
}

export default function TeacherLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <TeachingWorkspaceProvider>
      <div className="min-h-screen flex flex-col bg-surface-soft">
        <TeacherAuthGuard>{children}</TeacherAuthGuard>
      </div>
    </TeachingWorkspaceProvider>
  );
}
