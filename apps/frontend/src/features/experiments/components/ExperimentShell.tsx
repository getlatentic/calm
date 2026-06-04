"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { Button } from "@/shared/components/ui/Button";

import { EndStudyControl } from "./EndStudyControl";
import { useExperiment } from "../hooks/useExperiments";
import { useEndExperiment } from "../hooks/useExperimentResults";
import { ExperimentDetail } from "../lib/experiments";

const TABS = [
  { slug: "", label: "Overview" },
  { slug: "/h1", label: "H1" },
  { slug: "/h2", label: "H2" },
  { slug: "/run", label: "Run" },
  { slug: "/live", label: "Live" },
  { slug: "/results", label: "Results" },
  { slug: "/story", label: "Story" },
  { slug: "/compare", label: "Compare" },
];

const LIFECYCLE = ["Created", "Generating", "Generated", "Evaluated", "Ended"] as const;

/**
 * Coarse lifecycle state of the *real* study. Crucially, "Evaluated" advances only
 * on expert ratings (evaluation_mode live/mixed) — a synthetic-only dry run does NOT
 * advance it; that shows as the orthogonal "Rehearsed" chip instead.
 */
function lifecycleIndex(experiment: ExperimentDetail | undefined): number {
  if (experiment?.lifecycle_status === "ended") return 4;
  const mode = experiment?.evaluation_mode;
  if (mode === "live" || mode === "mixed") return 3;
  const executions = experiment?.executions ?? [];
  if (executions.some((e) => /run|queue|pending|progress/i.test(e.status ?? ""))) return 1;
  if (executions.some((e) => /succeed|complete|done/i.test(e.status ?? ""))) return 2;
  return 0;
}

/**
 * Persistent shell for one experiment: a header (code · lesson · lifecycle stepper ·
 * contextual primary action · End study) and a tab bar — Overview · Run · Live ·
 * Results · Story · Compare. Wraps every /research/experiments/[id]/* route so each
 * view is a focused surface instead of one long page.
 */
export function ExperimentShell({
  experimentId,
  children,
}: {
  experimentId: string;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const experimentQuery = useExperiment(experimentId);
  const endStudy = useEndExperiment(experimentId);

  const experiment = experimentQuery.data;
  const base = `/research/experiments/${experimentId}`;
  const stage = lifecycleIndex(experiment);
  const isEnded = stage === 4;
  const running = stage === 1;
  // Orthogonal to the lifecycle: a synthetic dry run has produced proxy ratings.
  const rehearsed =
    experiment?.evaluation_mode === "synthetic" || experiment?.evaluation_mode === "mixed";
  // The classroom context (grade · subject) — the study's scope, links up to the parent.
  const workspaceLabel = [
    experiment?.grade_level ?? experiment?.class_name,
    experiment?.subject_name,
  ]
    .filter(Boolean)
    .join(" · ");

  // Most-specific tab wins (so Overview doesn't light up on every sub-route).
  const activeSlug = TABS.reduce((best, tab) => {
    const href = base + tab.slug;
    const match = tab.slug === "" ? pathname === base : pathname.startsWith(href);
    return match && tab.slug.length >= best.length ? tab.slug : best;
  }, "");

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <nav className="flex flex-wrap items-center gap-1.5 text-xs text-(--muted)">
            <Link href="/research/investigations" className="hover:text-(--accent-deep)">
              Studies
            </Link>
            {workspaceLabel ? (
              <>
                <span aria-hidden>›</span>
                {experiment?.investigation_id ? (
                  <Link
                    href={`/research/investigations/${experiment.investigation_id}`}
                    className="hover:text-(--accent-deep)"
                    title={experiment.investigation_code ?? undefined}
                  >
                    {workspaceLabel}
                  </Link>
                ) : (
                  <span>{workspaceLabel}</span>
                )}
              </>
            ) : null}
            <span aria-hidden>›</span>
            <span className="font-semibold uppercase tracking-[0.12em] text-(--accent-deep)">
              Experiment
            </span>
          </nav>
          <h1 className="font-mono text-xl font-semibold tracking-tight text-(--ink)">
            {experiment?.experiment_code ?? experimentId}
          </h1>
          <p className="text-sm text-(--muted)">
            {experiment?.lesson_title ?? experiment?.plan_version_id ?? ""}
          </p>
        </div>
        <div className="flex flex-col items-end gap-2">
          <div className="flex items-center gap-2">
            {!isEnded ? (
              <Link href={running ? `${base}/live` : `${base}/run`}>
                <Button size="sm" variant="primary">
                  {running ? "Watch live →" : "Run test →"}
                </Button>
              </Link>
            ) : null}
            <EndStudyControl
              isEnded={isEnded}
              endedBy={experiment?.ended_by}
              onEnd={() => endStudy.mutate()}
              isEnding={endStudy.isPending}
            />
          </div>
        </div>
      </div>

      {/* Lifecycle stepper */}
      <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-medium">
        {LIFECYCLE.map((label, index) => (
          <span key={label} className="flex items-center gap-1.5">
            <span
              className={`rounded-none px-2.5 py-1 ${
                index === stage
                  ? "bg-(--accent) text-white"
                  : index < stage
                    ? "bg-(--accent-soft) text-(--accent-deep)"
                    : "bg-(--sunken) text-(--muted)"
              }`}
            >
              {label}
            </span>
            {index < LIFECYCLE.length - 1 ? (
              <span className="text-(--muted)">→</span>
            ) : null}
          </span>
        ))}
        {rehearsed ? (
          <span
            className="ml-2 rounded-none border border-dashed border-(--accent) px-2.5 py-1 text-(--accent-deep)"
            title="A synthetic dry run produced proxy ratings. These are excluded from reported expert results."
          >
            ⟳ Rehearsed
          </span>
        ) : null}
      </div>

      {/* Tab bar */}
      <nav className="flex flex-wrap gap-1 border-b border-(--line)">
        {TABS.map((tab) => {
          const active = tab.slug === activeSlug;
          return (
            <Link
              key={tab.slug}
              href={base + tab.slug}
              className={`-mb-px border-b-2 px-3 py-2 text-sm font-semibold transition ${
                active
                  ? "border-(--accent) text-(--accent-deep)"
                  : "border-transparent text-(--muted) hover:text-(--ink)"
              }`}
            >
              {tab.label}
            </Link>
          );
        })}
      </nav>

      <div>{children}</div>
    </div>
  );
}
