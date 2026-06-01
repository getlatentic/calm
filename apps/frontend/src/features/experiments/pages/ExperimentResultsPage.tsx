"use client";

import { useState } from "react";
import Link from "next/link";

import { Button } from "@/shared/components/ui/Button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/shared/components/ui/Card";

import { ExperimentReplayPanel } from "../components/ExperimentReplayPanel";
import { ReplayWalkthrough } from "../components/ReplayWalkthrough";
import { ScoreComparisonChart } from "../components/ScoreComparisonChart";
import { useExperimentResults } from "../hooks/useExperimentResults";

type ExperimentResultsPageProps = {
  experimentId: string;
};

const Stat = ({ label, value }: { label: string; value: string | number }) => (
  <Card padding="md">
    <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--muted)]">
      {label}
    </p>
    <p className="mt-1 text-lg font-semibold text-[color:var(--ink)]">{value}</p>
  </Card>
);

/**
 * Research view for one experiment: the score comparison (H1 C0-C3 curriculum
 * alignment; H2 P0 vs P1 learner-state suitability) and the reproducible replay of
 * every condition run. This is the analysis counterpart to the application views.
 */
export function ExperimentResultsPage({ experimentId }: ExperimentResultsPageProps) {
  const resultsQuery = useExperimentResults(experimentId);
  const results = resultsQuery.data;
  const [walkthroughOpen, setWalkthroughOpen] = useState(false);

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-6 py-10">
      <header className="space-y-2">
        <div className="flex items-center gap-3">
          <span className="inline-flex rounded-full bg-[color:var(--accent-soft)] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-[color:var(--accent-deep)]">
            Research view
          </span>
          <Link
            href={`/research/experiments/${experimentId}`}
            className="text-sm font-semibold text-[color:var(--accent-deep)] hover:underline"
          >
            ← Application view
          </Link>
        </div>
        <h1 className="text-3xl font-semibold tracking-tight text-[color:var(--ink)]">
          Results &amp; replay
        </h1>
        {results?.experiment_code && (
          <p className="text-sm text-[color:var(--muted)]">{results.experiment_code}</p>
        )}
      </header>

      {resultsQuery.isLoading ? (
        <p className="text-sm text-[color:var(--muted)]">Loading results…</p>
      ) : !results?.found ? (
        <p className="text-sm text-[color:var(--muted)]">
          No results yet — run an execution and collect rater scores first.
        </p>
      ) : (
        <>
          <Card
            padding="lg"
            className="flex flex-wrap items-center justify-between gap-4 bg-[color:var(--accent-soft)]"
          >
            <div className="space-y-1">
              <p className="text-sm font-semibold text-[color:var(--ink)]">
                Presenting this work?
              </p>
              <p className="text-sm text-[color:var(--muted)]">
                Walk an audience through the whole experiment, one step at a time.
              </p>
            </div>
            <Button onClick={() => setWalkthroughOpen(true)}>▶ Step through replay</Button>
          </Card>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Stat label="Executions" value={results.execution_count} />
            <Stat label="Condition runs" value={results.condition_run_count} />
            <Stat label="Packets" value={results.packet_count} />
            <Stat label="Ratings" value={results.rating_count} />
          </div>

          <Card padding="lg" className="space-y-6">
            <CardHeader>
              <CardTitle>Score comparison</CardTitle>
            </CardHeader>
            <CardContent className="space-y-8">
              <ScoreComparisonChart
                title="H1 — base-pack curriculum alignment (C0 → C3)"
                series={results.h1.series}
                maxScore={5}
              />
              <ScoreComparisonChart
                title="H2 — personalised learner fit (P0 vs P1)"
                series={results.h2.series}
                maxScore={4}
              />
            </CardContent>
          </Card>

          <Card padding="lg" className="space-y-4">
            <CardHeader>
              <CardTitle>Experiment replay</CardTitle>
            </CardHeader>
            <CardContent>
              <ExperimentReplayPanel replay={results.replay} />
            </CardContent>
          </Card>

          {walkthroughOpen && (
            <ReplayWalkthrough results={results} onClose={() => setWalkthroughOpen(false)} />
          )}
        </>
      )}
    </main>
  );
}
