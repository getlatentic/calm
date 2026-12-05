import { useInvestigation } from "@/features/experiments/hooks/useInvestigations";
import { useStudyRatingsTally } from "@/features/study-ratings/useStudyRatings";

import { pickDraw, pickLearner, pickLesson, planVersionIds, sortLessons } from "./exampleSelection";
import { useLessonRecord } from "./useLessonRecord";
import { useLessonTranscripts, useStudyDesign } from "./useStudyData";
import { useWalkthroughState } from "./useWalkthroughState";

/**
 * The example the walkthrough is drawn on: the chosen lesson (else the first in Part 2), its draw
 * and learner, and the data every step reads. Loading until the investigation and a lesson exist.
 */
export function useWalkthroughExample(investigationId: string) {
  const investigation = useInvestigation(investigationId).data;
  const [state, update] = useWalkthroughState();
  const lessons = sortLessons(investigation?.experiments);
  const tallies = useStudyRatingsTally(planVersionIds(lessons)).data ?? [];
  const lesson = pickLesson(lessons, state.lesson, tallies);
  const record = useLessonRecord(lesson?.experiment_id);
  const transcripts = useLessonTranscripts(lesson?.experiment_id).data;
  const design = useStudyDesign(investigationId).data;
  const learner = pickLearner(record.learners, state.learner);
  const draw = pickDraw(record.draws, state.draw);

  if (!investigation || !lesson) {
    return { kind: "loading" as const };
  }
  return {
    kind: "ready" as const,
    investigation,
    investigationId,
    lessons,
    lesson,
    tallies,
    record,
    transcripts,
    design,
    learner,
    draw,
    step: state.step,
    update,
  };
}

export type WalkthroughExample = Extract<ReturnType<typeof useWalkthroughExample>, { kind: "ready" }>;
