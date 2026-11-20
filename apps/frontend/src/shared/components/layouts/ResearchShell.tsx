import { Link } from "@/shared/router";
import { usePathname, useRouter } from "@/shared/router";
import type { ReactNode } from "react";

import { NeedsAClass } from "@/features/class-setup/NeedsAClass";
import ChangePasswordPage from "@/features/student/pages/ChangePasswordPage";
import { isAdminPath } from "@/features/admin/adminPages";
import { TeacherShell, type ShellSession } from "@/features/teaching-workspace/components/TeacherShell";
import { hasPanel } from "@/features/teaching-workspace/lib/pagesWithPanel";
import { ResearchManagerGate } from "@/shared/components/layouts/ResearchManagerGate";
import { ResearchRoleGuard } from "@/shared/components/layouts/ResearchRoleGuard";
import { NavUser } from "./NavUser";
import { UserMenu } from "@/shared/components/layouts/UserMenu";
import { useAuthMe, useRefreshAuthMe } from "@/shared/hooks/useAuthMe";
import { Wordmark } from "@/shared/brand/Wordmark";
import { signOut as endSession } from "@/shared/auth/signOut";

type ResearchShellProps = {
  children: ReactNode;
};

// Three containment-based destinations. Each owns a set of route prefixes so the right
// tab stays lit when you drill in (an experiment lives under Studies; learners under
// Setup). Story / H1 / H2 / New-baseline are no longer top-level — they live inside a
// study, an experiment, or Setup.
const navItems: { href: string; label: string; owns: string[] }[] = [
  // The home IS the studies portfolio; study detail lives under it.
  { href: "/research", label: "Studies", owns: ["/research/investigations"] },
  {
    href: "/research/experiments",
    label: "Experiments",
    owns: [
      "/research/experiments",
      "/research/h1",
      "/research/h2",
      "/research/story",
    ],
  },
  {
    href: "/admin/schools",
    label: "Setup",
    owns: ["/admin/schools", "/admin/learners"],
  },
  { href: "/research/plugins", label: "Plugins", owns: ["/research/plugins"] },
  { href: "/admin/ops", label: "Ops", owns: ["/admin/ops"] },
];

/** Wraps researcher routes with a shared local navigation shell.
 *
 *  Any authenticated role passes the gate, then `ResearchRoleGuard` checks the
 *  pathname's area against the caller's role; the researcher tab rail is shown
 *  only for research managers (every other role lands on the role-aware home
 *  and navigates from there).
 */
export function ResearchShell({ children }: ResearchShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { data: actor, isLoading: actorLoading } = useAuthMe();
  const refreshAuthMe = useRefreshAuthMe();
  const isManager = Boolean(actor?.is_research_manager);
  const isAuthenticated = Boolean(actor && actor.role !== "anonymous");
  const session: ShellSession = actorLoading ? "loading" : isAuthenticated ? "signed-in" : "signed-out";

  // Light the destination whose prefixes best match the path. "Studies" ("/research")
  // matches the home exactly OR any of its owned sub-routes (the study detail), so it
  // doesn't win on every sub-route via a bare prefix.
  const matchLength = (item: (typeof navItems)[number]): number => {
    const prefixes = item.owns.length > 0 ? item.owns : [item.href];
    const hit = prefixes.filter(
      (p) => pathname === p || pathname.startsWith(`${p}/`),
    );
    const ownMatch =
      hit.length > 0 ? Math.max(...hit.map((p) => p.length)) : -1;
    if (item.href === "/research") {
      return pathname === "/research" ? item.href.length : ownMatch;
    }
    return ownMatch;
  };
  const activeHref = navItems.reduce(
    (best, item) =>
      matchLength(item) > matchLength(best.item)
        ? { href: item.href, item }
        : best,
    {
      href: "",
      item: { href: "", label: "", owns: [] } as (typeof navItems)[number],
    },
  ).href;

  // Sign-out must LEAVE the current page: staying put parks the sign-in panel
  // on whatever (possibly role-privileged) URL the last user was reading, and
  // the next sign-in resumes there — a teacher signing in after a researcher
  // landed straight on an experiment detail (2026-06-11). Going to the
  // role-aware home gives every role a correct landing.
  const signOut = () => {
    void endSession().finally(refreshAuthMe);
    router.push("/app");
  };

  // A learner still on their starting password chooses their own first, on a page of its own.
  if (actor?.password_change_required) return <ChangePasswordPage />;

  // The H1/H2 rater packet workspace is a deliberately immersive, full-screen
  // tool — its own sidebar, slide-in drawer and h-screen layout live in
  // RaterPacketShell. Render it edge-to-edge (still gated) rather than boxing it
  // into the centred max-w-[1200px] research column, which on a wide monitor
  // leaves the rating workspace cramped between large empty gutters.
  const isImmersivePacket = /^\/research\/rater\/(?:h1|h2)\/.+/.test(pathname);
  if (isImmersivePacket) {
    return (
      <div className="min-h-screen bg-background">
        <ResearchManagerGate>
          <ResearchRoleGuard>{children}</ResearchRoleGuard>
        </ResearchManagerGate>
      </div>
    );
  }

  // The teacher workspace has its own frame: sidebar, page and right panel. An admin teaches
  // too, so their admin tools open in the same frame; while the person loads, an admin page
  // draws that frame so it does not jump once they are known.
  const isTeacherPath = /^\/app(?:\/|$)/.test(pathname);
  const isAdminTool = (actorLoading || actor?.role === "admin") && isAdminPath(pathname);
  if (isTeacherPath || isAdminTool) {
    return (
      <TeacherShell
        session={session}
        fillsFrame={hasPanel(pathname)}
        userMenu={
          isAuthenticated && actor ? (
            <NavUser actor={actor} onSignOut={signOut} settingsHref="/app/settings" />
          ) : null
        }
      >
        <ResearchManagerGate>
          <ResearchRoleGuard>
            {isTeacherPath ? <NeedsAClass>{children}</NeedsAClass> : children}
          </ResearchRoleGuard>
        </ResearchManagerGate>
      </TeacherShell>
    );
  }

  return (
    <div className="flex h-screen flex-col bg-background">
      <div className="mx-auto w-full max-w-[1200px] shrink-0 px-4 pt-4 sm:px-6">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
          <Link
            href="/research"
            className="font-(family-name:--font-display) text-base font-semibold tracking-[-0.01em] text-foreground no-underline hover:opacity-80"
          >
            <Wordmark size="sm" />
          </Link>
          {isAuthenticated && actor ? (
            <nav className="flex flex-wrap items-center gap-5 text-sm">
              {isManager
                ? navItems.map((item) => {
                    const active = item.href === activeHref;
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        className={`border-b-2 pb-1 transition-colors ${
                          active
                            ? "border-primary font-medium text-foreground"
                            : "border-transparent text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        {item.label}
                      </Link>
                    );
                  })
                : null}
              <UserMenu actor={actor} onSignOut={signOut} />
            </nav>
          ) : null}
        </header>
      </div>
      {/* The page scrolls under the header; a list page fills it and scrolls its table within. */}
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto flex h-full w-full max-w-[1200px] flex-col px-4 pt-4 pb-4 sm:px-6">
          <ResearchManagerGate>
            <ResearchRoleGuard>{children}</ResearchRoleGuard>
          </ResearchManagerGate>
        </div>
      </div>
    </div>
  );
}
