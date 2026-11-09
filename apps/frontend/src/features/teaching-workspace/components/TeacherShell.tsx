import type { ReactNode } from "react";

import { WorkspaceShell } from "@/shared/components/workspace/WorkspaceShell";
import { Link } from "@/shared/router";

import { TeacherSidebar } from "./TeacherSidebar";

/** The teacher's frame. The sidebar appears once someone is signed in. */
export function TeacherShell({
  signedIn,
  userMenu,
  fillsFrame,
  children,
}: {
  signedIn: boolean;
  /** The page carries its own padding and panel, so the frame adds none. */
  fillsFrame: boolean;
  userMenu: ReactNode;
  children: ReactNode;
}) {
  return (
    <WorkspaceShell
      top={
        <>
          <Link
            href="/research"
            className="font-(family-name:--font-display) text-base font-semibold tracking-[-0.01em] text-(--ink) no-underline hover:opacity-80"
          >
            Plan-to-Tutor
          </Link>
          {userMenu}
        </>
      }
      sidebar={signedIn ? <TeacherSidebar /> : null}
    >
      {fillsFrame ? children : <div className="mx-auto w-full max-w-[1200px] px-6 py-5">{children}</div>}
    </WorkspaceShell>
  );
}
