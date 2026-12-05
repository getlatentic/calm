import { useState } from "react";

import { useLearnerClasswork } from "@/features/study-classwork/useLearnerClasswork";
import { useStudyRatingsTally } from "@/features/study-ratings/useStudyRatings";

import type { ExperimentDetail } from "../lib/experiments";

import { useDiagnosticQuestions } from "../hooks/useDiagnosticQuestions";
import { useExperimentComparison } from "../hooks/useExperimentComparison";
import { useExperimentRatings, useExperimentStatistics } from "../hooks/useExperimentResults";
import { useExperiment } from "../hooks/useExperiments";
import { useExperimentStory } from "../hooks/useExperimentStory";
import { bandLabel } from "./compareLabels";
import { curriculumPlace, focalCaseOf, storyObjectives } from "./storyJourney";

type Comparison = NonNullable<ReturnType<typeof useExperimentComparison>["data"]>;
type Band = Comparison["h2_bands"][number];

const learnerBandLabel = (band: Band | undefined): string => (band ? bandLabel(band.band) : "the learner");

const lessonTitleOf = (experiment: ExperimentDetail | undefined, band: Band | undefined): string =>
  experiment?.lesson_title ?? band?.base?.topic ?? "Lesson";

const classNoteOf = (comparison: Comparison | undefined) =>
  comparison?.h1.find((pack) => pack.condition_code === "C3")?.manifest ?? null;

const planIdsOf = (planVersionId: null | string): string[] => (planVersionId ? [planVersionId] : []);

/** The study's ratings when the lesson was rated in the study; only other lessons read the live ones. */
function useRatingsEvidence(experimentId: string, planVersionId: null | string) {
  const tally = useStudyRatingsTally(planIdsOf(planVersionId));
  const studyTally = tally.data?.[0];
  const liveRatingsOf = tally.isSuccess && !studyTally ? experimentId : null;
  const ratings = useExperimentRatings(liveRatingsOf);
  const statistics = useExperimentStatistics(liveRatingsOf);
  return {
    studyHasRatings: Boolean(studyTally),
    ratings: ratings.data,
    statistics: statistics.data,
  };
}

/** The learner whose journey is shown: the one chosen, else the first. */
function useChosenBand(bands: Band[]) {
  const [chosenLearner, setChosenLearner] = useState<null | string>(null);
  const band = bands.find((entry) => entry.learner_id === chosenLearner) ?? bands.at(0);
  return { band, chooseLearner: setChosenLearner };
}

const storyFacts = (story: ReturnType<typeof useExperimentStory>["data"]) => ({
  curriculum: story?.curriculum,
  place: curriculumPlace(story?.curriculum),
  lessonPlan: story?.lesson_plan,
  objectives: storyObjectives(story?.lesson_plan?.lesson_plan_objectives),
});

function useClassworkOf(planVersionId: null | string, band: Band | undefined) {
  const classwork = useLearnerClasswork(planVersionId, band?.learner_id ?? "").data;
  return { classwork, hasClasswork: (classwork?.questions.length ?? 0) > 0 };
}

/** Everything the story's steps show about one learner's way through one experiment. */
export function useStoryJourney(experimentId: string) {
  const experimentQuery = useExperiment(experimentId);
  const comparison = useExperimentComparison(experimentId);
  const experiment = experimentQuery.data;
  const planVersionId = experiment?.plan_version_id ?? null;
  const evidence = useRatingsEvidence(experimentId, planVersionId);
  const story = useExperimentStory(experimentId);
  const diagnostic = useDiagnosticQuestions(planVersionId ?? undefined);

  const bands = comparison.data?.h2_bands ?? [];
  const { band, chooseLearner } = useChosenBand(bands);

  return {
    experimentId,
    bands,
    band,
    chooseLearner,
    bandLabel: learnerBandLabel(band),
    lessonTitle: lessonTitleOf(experiment, band),
    ...storyFacts(story.data),
    focalCase: focalCaseOf(experiment, band?.learner_id),
    ...useClassworkOf(planVersionId, band),
    diagnosticObjectives: diagnostic.data?.objectives ?? [],
    classNote: classNoteOf(comparison.data),
    ...evidence,
  };
}

export type StoryJourney = ReturnType<typeof useStoryJourney>;
