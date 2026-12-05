import type { ShellSession } from "@/features/teaching-workspace/components/TeacherShell";

import { signOut as endSession } from "@/shared/auth/signOut";
import { useAuthMe, useRefreshAuthMe } from "@/shared/hooks/useAuthMe";
import { usePathname, useRouter } from "@/shared/router";

import { chooseShell } from "./shellView";

function sessionOf(loading: boolean, signedIn: boolean): ShellSession {
  if (loading) {
    return "loading";
  }
  return signedIn ? "signed-in" : "signed-out";
}

/** What the research shell needs to draw: the frame to use, who is signed in, and how to sign out. */
export function useResearchShell() {
  const pathname = usePathname();
  const router = useRouter();
  const { data: actor, isLoading: actorLoading } = useAuthMe();
  const refreshAuthMe = useRefreshAuthMe();
  const signedIn = actor && actor.role !== "anonymous" ? actor : null;
  const session = sessionOf(actorLoading, signedIn !== null);

  // Sign-out must leave the current page: staying put parks the sign-in panel on whatever
  // (possibly role-privileged) URL the last user was reading, and the next sign-in resumes there.
  // The role-aware home gives every role a correct landing.
  const signOut = () => {
    void endSession().finally(refreshAuthMe);
    router.push("/app");
  };

  return {
    pathname,
    view: chooseShell({
      pathname,
      passwordChangeRequired: Boolean(actor?.password_change_required),
      actorLoading,
      isAdmin: actor?.role === "admin",
    }),
    session,
    actor: signedIn,
    isManager: Boolean(actor?.is_research_manager),
    signOut,
  };
}
