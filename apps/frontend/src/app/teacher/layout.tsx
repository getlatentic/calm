"use client";

import { useState, useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  TeacherProvider,
  useTeacher,
} from "@/features/personalization/context/TeacherContext";
import { getAuthCode } from "@/features/personalization/lib/auth";

function WorkspaceSelector() {
  const { workspaces, currentWorkspace, setWorkspace } = useTeacher();

  if (workspaces.length === 0) return null;

  return (
    <div className="flex items-center gap-2 text-sm">
      <span className="text-muted-foreground">Workspace:</span>
      <select
        className="bg-accent-soft/50 border-input rounded-md px-2 py-1 text-ink"
        value={currentWorkspace?.id || ""}
        onChange={(e) => {
          const ws = workspaces.find((w) => w.id === e.target.value);
          if (ws) setWorkspace(ws);
        }}
      >
        {workspaces.map((ws) => (
          <option key={ws.id} value={ws.id}>
            {ws.name}
          </option>
        ))}
      </select>
    </div>
  );
}

function TeacherToolbar() {
  const { currentWorkspace } = useTeacher();

  // Only show if we have a workspace (meaning we are loaded/logged in)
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
    <TeacherProvider>
      <div className="min-h-screen flex flex-col bg-surface-soft">
        <TeacherAuthGuard>{children}</TeacherAuthGuard>
      </div>
    </TeacherProvider>
  );
}
