"use client";

import type { ReactNode } from "react";

import { ExperimentStatistics } from "../components/ExperimentStatistics";
import { OfflineRatingImport } from "../components/OfflineRatingImport";
import { ResearchRatingsProgress } from "../components/ResearchRatingsProgress";
import { ResearchResultsSummary } from "../components/ResearchResultsSummary";
import { useExperiment } from "../hooks/useExperiments";
import { useExperimentRatings, useExperimentStatistics } from "../hooks/useExperimentResults";

/** A labelled sub-section inside the Results tab. */
function ResultsBlock({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="space-y-2">
      <h3 className="text-sm font-semibold uppercase tracking-wide text-(--muted)">{title}</h3>
      {children}
    </div>
  );
}

/** Results tab: what the run produced — generation summary, expert ratings, statistics. */
export default function ExperimentResultsPage({ experimentId }: { experimentId: string }) {
  const experimentQuery = useExperiment(experimentId);
  const ratingsQuery = useExperimentRatings(experimentId);
  const statisticsQuery = useExperimentStatistics(experimentId);
  const experiment = experimentQuery.data;
  const hasRun = (experiment?.executions?.length ?? 0) > 0;

  if (!hasRun) {
    return (
      <p className="mt-4 rounded-2xl border border-dashed border-(--line) bg-(--panel)/40 px-4 py-8 text-center text-sm text-(--muted)">
        Nothing to show yet. Start a run on the <span className="font-semibold">Run</span> tab —
        generation summary, expert ratings, and statistics appear here once it has run.
      </p>
    );
  }

  return (
    <div className="space-y-6 py-4">
      <ResultsBlock title="Generation summary">
        <ResearchResultsSummary execution={experiment?.executions?.[0]} />
      </ResultsBlock>
      <ResultsBlock title="Expert ratings">
        <ResearchRatingsProgress ratings={ratingsQuery.data} isLoading={ratingsQuery.isLoading} />
      </ResultsBlock>
      <ResultsBlock title="Statistical analysis">
        <ExperimentStatistics
          statistics={statisticsQuery.data}
          isLoading={statisticsQuery.isLoading}
        />
      </ResultsBlock>
      <ResultsBlock title="Offline ratings (real raters)">
        <OfflineRatingImport />
      </ResultsBlock>
    </div>
  );
}
