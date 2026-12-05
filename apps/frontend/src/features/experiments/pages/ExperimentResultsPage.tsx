import type { ReactNode } from "react";

import { StudyLessonResults } from "@/features/study-ratings/StudyLessonResults";
import { useStudyRatingsTally } from "@/features/study-ratings/useStudyRatings";
import { Section } from "@/shared/components/ui/Section";
import { assertNever } from "@/shared/lib/assertNever";

import type { ExperimentDetail } from "../lib/experiments";

import { EvaluationCharts } from "../components/charts/EvaluationCharts";
import { ExperimentStatistics } from "../components/ExperimentStatistics";
import { OfflineRatingImport } from "../components/OfflineRatingImport";
import { ResearchRatingsProgress } from "../components/ResearchRatingsProgress";
import { ResearchResultsSummary } from "../components/ResearchResultsSummary";
import { SyntheticProxyCard } from "../components/SyntheticProxyCard";
import { useExperimentRatings, useExperimentStatistics } from "../hooks/useExperimentResults";
import { useExperiment } from "../hooks/useExperiments";
import { Stack, TabPage } from "./parts/Layout";
import { NothingYet, NotYetEvaluated } from "./parts/ResultsParts";
import {
  hasRun,
  isConcluded,
  reportFlags,
  resolveResultsView,
  studyPlanIds,
} from "./resultsView";

type ExpertEvaluationProps = { children: ReactNode; concluded: boolean; hasExpert: boolean; };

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
  concluded: boolean;
  experiment: ExperimentDetail | undefined;
  experimentId: string;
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
        <ExpertEvaluation concluded={concluded} hasExpert={hasExpert}>
          <ResearchRatingsProgress isLoading={ratingsQuery.isLoading} ratings={ratings} />
          <ExperimentStatistics isLoading={statisticsQuery.isLoading} statistics={stats} />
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
    case "report":
      return <ResultsReport concluded={concluded} experiment={experiment} experimentId={experimentId} />;
    case "studyResults":
      return (
        <TabPage gap={8}>
          <StudyLessonResults experimentId={experimentId} />
        </TabPage>
      );
    default:
      return assertNever(view);
  }
}
