"use client";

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

/**
 * Research results dashboard for one study: generation summary (latest execution),
 * rater-rating progress, and the research-manager end-study action. The capstone of
 * the research flow — where results trickle in and the manager closes the study.
 */
export default function ExperimentResultsPage({ experimentId }: { experimentId: string }) {
  const experimentQuery = useExperiment(experimentId);
  const ratingsQuery = useExperimentRatings(experimentId);
  const statisticsQuery = useExperimentStatistics(experimentId);
  const endStudy = useEndExperiment(experimentId);

  const experiment = experimentQuery.data;
  const isEnded = experiment?.lifecycle_status === "ended";

  return (
    <main className="mx-auto w-full max-w-[68rem] p-6 md:p-8">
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
          <div className="flex items-center gap-2">
            <Link href={`/research/experiments/${experimentId}/story`}>
              <Button variant="secondary">Experiment story</Button>
            </Link>
            <Link href={`/research/experiments/${experimentId}/compare`}>
              <Button variant="secondary">Compare conditions</Button>
            </Link>
            <Link href={`/research/experiments/${experimentId}`}>
              <Button variant="ghost">Back to experiment</Button>
            </Link>
          </div>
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

      <div className="space-y-8">
        <section className="space-y-3">
          <h2 className="text-lg font-semibold text-(--ink)">Synthetic test harness</h2>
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

        <section className="space-y-3">
          <h2 className="text-lg font-semibold text-(--ink)">Generation summary</h2>
          <ResearchResultsSummary execution={experiment?.executions?.[0]} />
        </section>

        <section className="space-y-3">
          <h2 className="text-lg font-semibold text-(--ink)">Rating progress</h2>
          <ResearchRatingsProgress
            ratings={ratingsQuery.data}
            isLoading={ratingsQuery.isLoading}
          />
        </section>

        <section className="space-y-3">
          <h2 className="text-lg font-semibold text-(--ink)">Statistical analysis</h2>
          <ExperimentStatistics
            statistics={statisticsQuery.data}
            isLoading={statisticsQuery.isLoading}
          />
        </section>

        <section className="space-y-3">
          <h2 className="text-lg font-semibold text-(--ink)">Offline ratings</h2>
          <OfflineRatingImport />
        </section>
      </div>
    </main>
  );
}
