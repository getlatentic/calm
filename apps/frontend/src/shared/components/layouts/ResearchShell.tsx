"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

import { Card } from "@/shared/components/ui/Card";

type ResearchShellProps = {
  children: ReactNode;
};

// Three containment-based destinations. Each owns a set of route prefixes so the right
// tab stays lit when you drill in (an experiment lives under Studies; learners under
// Setup). Story / H1 / H2 / New-baseline are no longer top-level — they live inside a
// study, an experiment, or Setup.
const navItems: { href: string; label: string; owns: string[] }[] = [
  { href: "/research", label: "Dashboard", owns: [] },
  {
    href: "/research/investigations",
    label: "Studies",
    owns: ["/research/investigations", "/research/experiments", "/research/h1", "/research/h2", "/research/story"],
  },
  { href: "/research/setup", label: "Setup", owns: ["/research/setup", "/research/learners"] },
];

/** Wraps researcher routes with a shared local navigation shell. */
export function ResearchShell({ children }: ResearchShellProps) {
  const pathname = usePathname();

  // Light the destination whose prefixes best match the path. Dashboard ("/research")
  // matches only exactly, so it doesn't win on every sub-route.
  const matchLength = (item: (typeof navItems)[number]): number => {
    if (item.href === "/research") return pathname === "/research" ? item.href.length : -1;
    const prefixes = item.owns.length > 0 ? item.owns : [item.href];
    const hit = prefixes.filter((p) => pathname === p || pathname.startsWith(`${p}/`));
    return hit.length > 0 ? Math.max(...hit.map((p) => p.length)) : -1;
  };
  const activeHref = navItems.reduce(
    (best, item) => (matchLength(item) > matchLength(best.item) ? { href: item.href, item } : best),
    { href: "", item: { href: "", label: "", owns: [] } as (typeof navItems)[number] }
  ).href;

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top_left,_rgba(227,111,43,0.16),_transparent_38%),linear-gradient(180deg,_rgba(255,255,255,0.88),_rgba(247,242,234,0.95))]">
      <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-4 px-6 py-4">
        <Card
          variant="glass"
          padding="sm"
          className="flex flex-wrap items-center justify-between gap-3"
        >
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[color:var(--muted)]">
            Research workspace
          </p>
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
