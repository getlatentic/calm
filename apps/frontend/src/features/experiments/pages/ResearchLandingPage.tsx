"use client";

import Link from "next/link";

import { Card } from "@/shared/components/ui/Card";

const cards = [
  {
    href: "/research/h1",
    eyebrow: "H1",
    title: "Curriculum-alignment experiments",
    body: "Inspect baseline experiments and launch or review the C0-C3 condition set.",
  },
  {
    href: "/research/h2",
    eyebrow: "H2",
    title: "Personalization experiments",
    body: "Track learner evidence, focal selections, and P0/P1 personalization runs.",
  },
  {
    href: "/research/setup",
    eyebrow: "Setup",
    title: "School onboarding",
    body: "Create schools, configure workspaces, and assign learners before running studies.",
  },
  {
    href: "/research/learners",
    eyebrow: "Learners",
    title: "Study roster",
    body: "Review learner cohorts and evidence context without entering the teacher roster flow.",
  },
];

/** Renders the top-level landing page for research operations. */
export function ResearchLandingPage() {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-6 py-10">
      <header className="max-w-3xl space-y-3">
        <div className="inline-flex rounded-full bg-[color:var(--accent-soft)] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-[color:var(--accent-deep)]">
          Research
        </div>
        <h1 className="text-4xl font-semibold tracking-tight text-[color:var(--ink)]">
          Run the study by role, not by internal IDs.
        </h1>
        <p className="text-base leading-relaxed text-[color:var(--muted)]">
          Create the experiment baseline first, then move into H1 or H2 depending on what you are
          measuring. School onboarding and learner evidence stay available as separate tools.
        </p>
      </header>

      <div className="grid gap-4 md:grid-cols-2">
        {cards.map((card) => (
          <Link key={card.href} href={card.href}>
            <Card
              variant="glass"
              padding="lg"
              className="h-full space-y-3 border transition hover:border-[color:var(--accent)]"
            >
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--muted)]">
                {card.eyebrow}
              </p>
              <h2 className="text-xl font-semibold text-[color:var(--ink)]">{card.title}</h2>
              <p className="text-sm leading-relaxed text-[color:var(--muted)]">{card.body}</p>
            </Card>
          </Link>
        ))}
      </div>

      <Card variant="glass" padding="lg" className="space-y-3">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--muted)]">
          Start here
        </p>
        <h2 className="text-lg font-semibold text-[color:var(--ink)]">
          Create a research baseline before choosing a hypothesis lane.
        </h2>
        <p className="text-sm text-[color:var(--muted)]">
          Baseline creation is hypothesis-neutral: select school, workspace, lesson, and approved
          version once, then branch into H1 or H2 from the overview page.
        </p>
        <Link
          href="/research/experiments/new"
          className="inline-flex rounded-full bg-[color:var(--accent)] px-4 py-2 text-sm font-semibold text-white hover:bg-[color:var(--accent-deep)]"
        >
          Create experiment baseline
        </Link>
      </Card>
    </main>
  );
}
