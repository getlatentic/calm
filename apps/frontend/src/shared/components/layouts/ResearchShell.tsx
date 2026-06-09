"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

import { ResearchManagerGate } from "@/shared/components/layouts/ResearchManagerGate";
import { useAuthMe, useRefreshAuthMe } from "@/shared/hooks/useAuthMe";
import { clearAuthCode } from "@/shared/lib/auth";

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
    owns: ["/research/experiments", "/research/h1", "/research/h2", "/research/story"],
  },
  { href: "/research/setup", label: "Setup", owns: ["/research/setup", "/research/learners"] },
];

/** Wraps researcher routes with a shared local navigation shell.
 *
 *  Any authenticated role passes the gate; the researcher tab rail is shown
 *  only for research managers (every other role lands on the role-aware home
 *  and navigates from there).
 */
export function ResearchShell({ children }: ResearchShellProps) {
  const pathname = usePathname();
  const { data: actor } = useAuthMe();
  const refreshAuthMe = useRefreshAuthMe();
  const isManager = Boolean(actor?.is_research_manager);
  const isAuthenticated = Boolean(actor && actor.role !== "anonymous");

  // Light the destination whose prefixes best match the path. "Studies" ("/research")
  // matches the home exactly OR any of its owned sub-routes (the study detail), so it
  // doesn't win on every sub-route via a bare prefix.
  const matchLength = (item: (typeof navItems)[number]): number => {
    const prefixes = item.owns.length > 0 ? item.owns : [item.href];
    const hit = prefixes.filter((p) => pathname === p || pathname.startsWith(`${p}/`));
    const ownMatch = hit.length > 0 ? Math.max(...hit.map((p) => p.length)) : -1;
    if (item.href === "/research") {
      return pathname === "/research" ? item.href.length : ownMatch;
    }
    return ownMatch;
  };
  const activeHref = navItems.reduce(
    (best, item) => (matchLength(item) > matchLength(best.item) ? { href: item.href, item } : best),
    { href: "", item: { href: "", label: "", owns: [] } as (typeof navItems)[number] }
  ).href;

  const signOut = () => {
    clearAuthCode();
    refreshAuthMe();
  };

  return (
    <div className="min-h-screen bg-(--bg)">
      <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-4 px-6 py-4">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-(--line) pb-3">
          <Link
            href="/research"
            className="font-(family-name:--font-display) text-base font-semibold tracking-[-0.01em] text-(--ink) no-underline hover:opacity-80"
          >
            Plan-to-Tutor
          </Link>
          {isAuthenticated ? (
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
                            ? "border-(--accent) font-medium text-(--ink)"
                            : "border-transparent text-(--ink-2) hover:text-(--ink)"
                        }`}
                      >
                        {item.label}
                      </Link>
                    );
                  })
                : null}
              <span className="flex items-center gap-2 text-xs text-(--ink-2)">
                <span
                  className="border border-(--line-2) bg-(--surface) px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-(--ink)"
                  aria-label="Role"
                >
                  {actor?.role}
                </span>
                <span className="text-(--faint)">{actor?.email ?? actor?.auth_id}</span>
                <button
                  type="button"
                  onClick={signOut}
                  className="text-(--ink-2) underline-offset-2 hover:text-(--ink) hover:underline"
                >
                  Sign out
                </button>
              </span>
            </nav>
          ) : null}
        </header>
        <ResearchManagerGate>{children}</ResearchManagerGate>
      </div>
    </div>
  );
}
