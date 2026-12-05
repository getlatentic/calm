import type { ComparePackManifest, LessonNoteManifest } from "@calm/react";

import { useLessonNote } from "@/features/content/hooks/useLessonNote";
import { usePlanVersion } from "@/features/lesson-plan/hooks/usePlanVersion";
import { raterNames } from "@/features/study-ratings/RatingParts";
import { useStudyInstrument, useStudyRatings } from "@/features/study-ratings/useStudyRatings";
import type { InstrumentCriterion, StudyInstrument, StudyRatings } from "@/features/study-ratings/types";

import { LessonObjective, lessonObjectives } from "./objectives";
import { usePackManifest } from "./usePackManifest";

export type Part1View =
  | { kind: "loading" }
  | { kind: "failed" }
  | {
      kind: "ready";
      objectives: LessonObjective[];
      criteria: InstrumentCriterion[];
      instrument: StudyInstrument;
      ratings: StudyRatings;
      names: Map<string, string>;
      manifest: ComparePackManifest;
      note: LessonNoteManifest | undefined;
    };

/** What a Part 1 review shows: loading, failed, or the lesson's objectives with the note and its ratings. */
export function usePart1Review(planVersionId: string, noteId: string): Part1View {
  const plan = usePlanVersion(planVersionId);
  const note = useLessonNote(planVersionId);
  const manifest = usePackManifest(noteId);
  const ratings = useStudyRatings(noteId);
  const instrument = useStudyInstrument();

  const loading = [plan, manifest, ratings, instrument].some((query) => query.isLoading);
  if (loading || note.isLoading) return { kind: "loading" };
  if (!plan.data || !manifest.data || !ratings.data || !instrument.data) return { kind: "failed" };
  return {
    kind: "ready",
    objectives: lessonObjectives(plan.data.session_plan),
    criteria: instrument.data.part_1,
    instrument: instrument.data,
    ratings: ratings.data,
    names: raterNames(ratings.data.documents),
    manifest: manifest.data,
    note: note.manifest,
  };
}
