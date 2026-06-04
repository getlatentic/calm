"use client";

import type { ReactNode } from "react";
import Link from "next/link";

import { Button } from "@/shared/components/ui/Button";

import { EndStudyControl } from "../components/EndStudyControl";
import { ExperimentStatistics } from "../components/ExperimentStatistics";
import { OfflineRatingImport } from "../components/OfflineRatingImport";
import { ResearchRatingsProgress } from "../components/ResearchRatingsProgress";
import { ResearchResultsSummary } from "../components/ResearchResultsSummary";
import { SyntheticTestPanel } from "../components/SyntheticTestPanel";
import { useExperiment } from "../hooks/useExperiments";
import {
  useEndExperiment,
  useExperimentRatings,
  useExperimentStatistics,
} from "../hooks/useExperimentResults";

/** A labelled sub-section inside the Results zone. */
function ResultsBlock({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="space-y-2">
      <h3 className="text-sm font-semibold uppercase tracking-wide text-(--muted)">{title}</h3>
      {children}
    </div>
  );
}

/**
 * Research results dashboard for one study, in two zones: ① run the synthetic test
 * (the harness), then ② results — generation summary, expert ratings, and the
 * hypothesis tests, revealed only once a run exists.
 */
export default function ExperimentResultsPage({ experimentId }: { experimentId: string }) {
  const experimentQuery = useExperiment(experimentId);
  const ratingsQuery = useExperimentRatings(experimentId);
  const statisticsQuery = useExperimentStatistics(experimentId);
  const endStudy = useEndExperiment(experimentId);

  const experiment = experimentQuery.data;
  const isEnded = experiment?.lifecycle_status === "ended";
  // Progressive disclosure: results only make sense once a generation has run.
  const hasRun = (experiment?.executions?.length ?? 0) > 0;

  return (
    <main className="w-full py-8">
      <header className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <p className="text-sm uppercase tracking-wide text-(--accent-deep)">Research results</p>
          <h1 className="text-2xl font-semibold text-(--ink)">
            {experiment?.experiment_code ?? "Study"}
          </h1>
          <p className="text-sm text-(--muted)">
            {experiment?.lesson_title ?? experiment?.plan_version_id ?? experimentId}
          </p>
        </div>
        <div className="flex flex-col items-end gap-3">
          <Link href={`/research/experiments/${experimentId}`}>
            <Button variant="ghost" size="sm">
              ← Back to experiment
            </Button>
          </Link>
          <EndStudyControl
            isEnded={isEnded}
            endedBy={experiment?.ended_by}
            onEnd={() => endStudy.mutate()}
            isEnding={endStudy.isPending}
          />
        </div>
      </header>

      {experimentQuery.isError ? (
        <p className="mb-4 text-sm text-rose-600">Couldn&apos;t load the study.</p>
      ) : null}

      <div className="space-y-10">
        <section className="space-y-3">
          <div className="space-y-0.5">
            <h2 className="text-lg font-semibold text-(--ink)">① Run the synthetic test</h2>
            <p className="text-xs text-(--muted)">
              A dry run of the pipeline. Generate the packs, let the synthetic teacher and
              raters work, and watch progress live. Results appear in section ② below.
            </p>
          </div>
          <SyntheticTestPanel
            experimentId={experimentId}
            readiness={experiment?.readiness}
            context={{
              schoolName: experiment?.school_name,
              className: experiment?.class_name,
              subjectName: experiment?.subject_name,
              gradeLevel: experiment?.grade_level,
              term: experiment?.term,
              lessonTitle: experiment?.lesson_title,
            }}
          />
        </section>

        <section className="space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-0.5">
              <h2 className="text-lg font-semibold text-(--ink)">② Results</h2>
              <p className="text-xs text-(--muted)">
                What the run produced — packs generated, expert ratings, and the hypothesis tests.
              </p>
            </div>
            {hasRun ? (
              <div className="flex items-center gap-2">
                <Link href={`/research/experiments/${experimentId}/story`}>
                  <Button variant="secondary" size="sm">
                    Story
                  </Button>
                </Link>
                <Link href={`/research/experiments/${experimentId}/compare`}>
                  <Button variant="secondary" size="sm">
                    Compare conditions
                  </Button>
                </Link>
              </div>
            ) : null}
          </div>

          {hasRun ? (
            <div className="space-y-6">
              <ResultsBlock title="Generation summary">
                <ResearchResultsSummary execution={experiment?.executions?.[0]} />
              </ResultsBlock>
              <ResultsBlock title="Expert ratings">
                <ResearchRatingsProgress
                  ratings={ratingsQuery.data}
                  isLoading={ratingsQuery.isLoading}
                />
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
          ) : (
            <p className="rounded-2xl border border-dashed border-(--line) bg-(--panel)/40 px-4 py-6 text-center text-sm text-(--muted)">
              Nothing to show yet. Run the test in section ① — generation summary, expert
              ratings, and statistics appear here once it has run.
            </p>
          )}
        </section>
      </div>
    </main>
  );
}
