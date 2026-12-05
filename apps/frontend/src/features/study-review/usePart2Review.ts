import type { ComparePackManifest, LessonNoteManifest } from "@calm/react";

import type { ObjectiveStateRow } from "@/features/experiments/lib/learnerState";
import type { LearnerClasswork } from "@/features/study-classwork/types";
import type { InstrumentCriterion, StudyInstrument, StudyRatings } from "@/features/study-ratings/types";

import { useLessonNote } from "@/features/content/hooks/useLessonNote";
import { usePlanVersion } from "@/features/lesson-plan/hooks/usePlanVersion";
import { useLearnerClasswork } from "@/features/study-classwork/useLearnerClasswork";
import { raterNames } from "@/features/study-ratings/RatingParts";
import { useStudyInstrument, useStudyRatings } from "@/features/study-ratings/useStudyRatings";

import { comparedObjectives, LessonObjective, lessonObjectives } from "./objectives";
import { usePackManifest } from "./usePackManifest";

export type Part2View =
  | {
      classwork: LearnerClasswork;
      compared: LessonObjective[];
      criteria: InstrumentCriterion[];
      instrument: StudyInstrument;
      kind: "ready";
      names: Map<string, string>;
      note: LessonNoteManifest | undefined;
      others: LessonObjective[];
      p0: ComparePackManifest;
      p1: ComparePackManifest;
      ratings: StudyRatings;
      states: Map<string, ObjectiveStateRow>;
      total: number;
    }
  | { kind: "failed" }
  | { kind: "loading" };

/** Which lesson, learner and pair of notes a Part 2 review is of. */
export type Part2Ids = { learnerId: string; p0Id: string; p1Id: string; planVersionId: string };

/**
 * What a Part 2 review shows: loading, failed, or the lesson's objectives split into those the
 * learner has marked class work for (compared) and the rest, with both notes and the ratings.
 */
export function usePart2Review(
  { planVersionId, learnerId, p0Id, p1Id }: Part2Ids,
  states: ObjectiveStateRow[],
): Part2View {
  const plan = usePlanVersion(planVersionId);
  const note = useLessonNote(planVersionId);
  const classwork = useLearnerClasswork(planVersionId, learnerId);
  const p0 = usePackManifest(p0Id);
  const p1 = usePackManifest(p1Id);
  const ratings = useStudyRatings(p1Id);
  const instrument = useStudyInstrument();

  const loading = [plan, classwork, p0, p1, ratings, instrument].some((query) => query.isLoading);
  if (loading || note.isLoading) {
    return { kind: "loading" };
  }
  if (!plan.data || !classwork.data || !p0.data || !p1.data || !ratings.data || !instrument.data) {
    return { kind: "failed" };
  }
  const objectives = lessonObjectives(plan.data.session_plan);
  const comparedIds = comparedObjectives(objectives, classwork.data);
  return {
    kind: "ready",
    compared: objectives.filter((objective) => comparedIds.has(objective.id)),
    others: objectives.filter((objective) => !comparedIds.has(objective.id)),
    total: objectives.length,
    states: new Map(states.map((state) => [state.objectiveId, state])),
    criteria: instrument.data.part_2,
    instrument: instrument.data,
    ratings: ratings.data,
    names: raterNames(ratings.data.documents),
    classwork: classwork.data,
    p0: p0.data,
    p1: p1.data,
    note: note.manifest,
  };
}
