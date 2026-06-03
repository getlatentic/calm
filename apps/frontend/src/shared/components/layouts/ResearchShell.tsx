"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

import { Card } from "@/shared/components/ui/Card";

type ResearchShellProps = {
  children: ReactNode;
};

const navItems = [
  { href: "/research", label: "Overview" },
  { href: "/research/experiments", label: "Experiments" },
  { href: "/research/story", label: "Story" },
  { href: "/research/investigations", label: "Investigations" },
  { href: "/research/h1", label: "H1 lane" },
  { href: "/research/h2", label: "H2 lane" },
  { href: "/research/setup", label: "School setup" },
  { href: "/research/learners", label: "Learners" },
  { href: "/research/experiments/new", label: "New baseline" },
];

/** Wraps researcher routes with a shared local navigation shell. */
export function ResearchShell({ children }: ResearchShellProps) {
  const pathname = usePathname();

  // Highlight exactly one tab: the most-specific matching href. The root "/research"
  // matches only on an exact path (otherwise it would light up on every sub-route).
  const matchLength = (href: string): number => {
    if (href === "/research") return pathname === "/research" ? href.length : -1;
    return pathname === href || pathname.startsWith(`${href}/`) ? href.length : -1;
  };
  const activeHref = navItems.reduce(
    (best, item) => (matchLength(item.href) > matchLength(best) ? item.href : best),
    ""
  );

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top_left,_rgba(227,111,43,0.16),_transparent_38%),linear-gradient(180deg,_rgba(255,255,255,0.88),_rgba(247,242,234,0.95))]">
      <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-6 px-6 py-6">
        <Card
          variant="glass"
          padding="md"
          className="flex flex-wrap items-center justify-between gap-4"
        >
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[color:var(--muted)]">
              Research workspace
            </p>
            <h1 className="text-xl font-semibold text-[color:var(--ink)]">
              Experiments, setup, and learner evidence
            </h1>
          </div>
          <nav className="flex flex-wrap items-center gap-2 text-sm font-semibold">
            {navItems.map((item) => {
              const active = item.href === activeHref;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`rounded-full px-4 py-2 transition ${
                    active
                      ? "bg-[color:var(--accent)] text-white"
                      : "border border-[color:var(--line)] text-[color:var(--ink)] hover:border-[color:var(--accent)]"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </Card>
        {children}
      </div>
    </div>
  );
}
