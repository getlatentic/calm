import type { ReactNode } from "react";

import { Section } from "@/shared/components/ui/Section";
import { StudyLessonResults } from "@/features/study-ratings/StudyLessonResults";
import { useStudyRatingsTally } from "@/features/study-ratings/useStudyRatings";

import { ExperimentStatistics } from "../components/ExperimentStatistics";
import { EvaluationCharts } from "../components/charts/EvaluationCharts";
import { OfflineRatingImport } from "../components/OfflineRatingImport";
import { ResearchRatingsProgress } from "../components/ResearchRatingsProgress";
import { ResearchResultsSummary } from "../components/ResearchResultsSummary";
import { SyntheticProxyCard } from "../components/SyntheticProxyCard";
import { useExperiment } from "../hooks/useExperiments";
import type { ExperimentDetail } from "../lib/experiments";
import { useExperimentRatings, useExperimentStatistics } from "../hooks/useExperimentResults";
import { assertNever } from "@/shared/lib/assertNever";
import {
  hasRun,
  isConcluded,
  reportFlags,
  resolveResultsView,
  studyPlanIds,
} from "./resultsView";
import { Stack, TabPage } from "./parts/Layout";
import { NotYetEvaluated, NothingYet } from "./parts/ResultsParts";

type ExpertEvaluationProps = { hasExpert: boolean; concluded: boolean; children: ReactNode };

/** The reported figures once an expert has rated; before that, what to do next. */
function ExpertEvaluation({ hasExpert, concluded, children }: ExpertEvaluationProps) {
  if (hasExpert) return <Stack gap={6}>{children}</Stack>;
  return <NotYetEvaluated concluded={concluded} />;
}

function ResultsReport({
  experimentId,
  experiment,
  concluded,
}: {
  experimentId: string;
  experiment: ExperimentDetail | undefined;
  concluded: boolean;
}) {
  const ratingsQuery = useExperimentRatings(experimentId);
  const statisticsQuery = useExperimentStatistics(experimentId);
  const ratings = ratingsQuery.data;
  const stats = statisticsQuery.data;
  const { hasExpert, hasCharts, canImport } = reportFlags(ratings, stats, concluded);
  const synthetic = ratings?.synthetic;
  return (
    <TabPage gap={8}>
      <Section title="Generation summary">
        <ResearchResultsSummary execution={experiment?.executions?.[0]} />
      </Section>

      <Section title="Expert evaluation · reported">
        <ExpertEvaluation hasExpert={hasExpert} concluded={concluded}>
          <ResearchRatingsProgress ratings={ratings} isLoading={ratingsQuery.isLoading} />
          <ExperimentStatistics statistics={stats} isLoading={statisticsQuery.isLoading} />
        </ExpertEvaluation>
      </Section>

      {hasCharts && (
        <Section title="Charts">
          <EvaluationCharts statistics={stats} variant="full" />
        </Section>
      )}

      {synthetic && (
        <Section title="Synthetic rehearsal · proxy">
          <SyntheticProxyCard synthetic={synthetic} />
        </Section>
      )}

      {canImport && (
        <Section title="Add expert ratings (offline import)">
          <OfflineRatingImport />
        </Section>
      )}
    </TabPage>
  );
}

/**
 * Results tab: what the run produced, split by provenance. The Expert zone (reported)
 * sits on top — its numbers are expert-only; when no expert raters have scored it yet,
 * an empty state points to the next action. Synthetic dry-run ratings are demoted to a
 * clearly-labelled proxy card below, never mixed into the reported figures.
 */
export default function ExperimentResultsPage({ experimentId }: { experimentId: string }) {
  const experimentQuery = useExperiment(experimentId);
  const experiment = experimentQuery.data;
  const concluded = isConcluded(experiment);
  const studyTally = useStudyRatingsTally(studyPlanIds(experiment)).data?.[0];
  const view = resolveResultsView({
    hasRun: hasRun(experiment),
    concluded,
    hasStudyTally: Boolean(studyTally),
  });

  switch (view) {
    case "nothingYet":
      return <NothingYet />;
    case "studyResults":
      return (
        <TabPage gap={8}>
          <StudyLessonResults experimentId={experimentId} />
        </TabPage>
      );
    case "report":
      return <ResultsReport experimentId={experimentId} experiment={experiment} concluded={concluded} />;
    default:
      return assertNever(view);
  }
}
