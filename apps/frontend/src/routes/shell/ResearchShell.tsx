import type { ReactNode } from "react";

import type { AuthMe } from "@/shared/api/auth";

import { NeedsAClass } from "@/features/class-setup/NeedsAClass";
import ChangePasswordPage from "@/features/student/pages/ChangePasswordPage";
import { TeacherShell } from "@/features/teaching-workspace/components/TeacherShell";
import { frameOf } from "@/features/teaching-workspace/lib/pagesWithPanel";
import { NavUser } from "@/shared/components/layouts/NavUser";
import { ResearchHeader } from "@/shared/components/layouts/ResearchHeader";
import { ResearchManagerGate } from "@/shared/components/layouts/ResearchManagerGate";
import { ResearchRoleGuard } from "@/shared/components/layouts/ResearchRoleGuard";
import { assertNever } from "@/shared/lib/assertNever";

import { useResearchShell } from "./useResearchShell";

/** The page, behind the gate for any signed-in role, then checked against the role for its area. */
function Guarded({ children }: { children: ReactNode }) {
  return (
    <ResearchManagerGate>
      <ResearchRoleGuard>{children}</ResearchRoleGuard>
    </ResearchManagerGate>
  );
}

function ImmersiveLayout({ children }: { children: ReactNode }) {
  return <div className="min-h-screen bg-background">{children}</div>;
}

/** The signed-in person's menu at the foot of the teacher sidebar; none when nobody is signed in. */
function teacherUserMenu(actor: AuthMe | null, onSignOut: () => void) {
  if (!actor) {
    return null;
  }
  return <NavUser actor={actor} settingsHref="/app/settings" onSignOut={onSignOut} />;
}

/** The page, inside the class-setup prompt while the teacher has no class yet. */
function ClassPrompt({ needsAClass, children }: { children: ReactNode; needsAClass: boolean }) {
  if (needsAClass) {
    return <NeedsAClass>{children}</NeedsAClass>;
  }
  return <>{children}</>;
}

/** The research workspace: the header on top, and the page scrolling under it. */
function ResearchLayout({ header, children }: { children: ReactNode; header: ReactNode }) {
  return (
    <div className="flex h-screen flex-col bg-background">
      <div className="mx-auto w-full max-w-[1200px] shrink-0 px-4 pt-4 sm:px-6">{header}</div>
      {/* The page scrolls under the header; a list page fills it and scrolls its table within. */}
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto flex h-full w-full max-w-[1200px] flex-col px-4 pt-4 pb-4 sm:px-6">{children}</div>
      </div>
    </div>
  );
}

/**
 * Wraps researcher routes with a shared local navigation shell.
 *
 *  Any authenticated role passes the gate, then `ResearchRoleGuard` checks the
 *  pathname's area against the caller's role; the researcher tab rail is shown
 *  only for research managers (every other role lands on the role-aware home
 *  and navigates from there).
 */
export function ResearchShell({ children }: { children: ReactNode }) {
  const shell = useResearchShell();
  const { view } = shell;
  switch (view.kind) {
    case "change-password":
      // A learner still on their starting password chooses their own first, on a page of its own.
      return <ChangePasswordPage />;
    case "immersive":
      return (
        <ImmersiveLayout>
          <Guarded>{children}</Guarded>
        </ImmersiveLayout>
      );
    case "research":
      return (
        <ResearchLayout
          header={
            <ResearchHeader
              actor={shell.actor}
              isManager={shell.isManager}
              pathname={shell.pathname}
              onSignOut={shell.signOut}
            />
          }
        >
          <Guarded>{children}</Guarded>
        </ResearchLayout>
      );
    case "teacher": {
      const userMenu = teacherUserMenu(shell.actor, shell.signOut);
      return (
        <TeacherShell frame={frameOf(shell.pathname)} session={shell.session} userMenu={userMenu}>
          <Guarded>
            <ClassPrompt needsAClass={view.needsAClass}>{children}</ClassPrompt>
          </Guarded>
        </TeacherShell>
      );
    }
    default:
      return assertNever(view);
  }
}
