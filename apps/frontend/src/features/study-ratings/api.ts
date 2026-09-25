import { apiFetch } from "@/shared/api/client";

import { RatedSet, StudyInstrument, StudyRatings, StudyRatingsTally } from "./types";

/** Every study rating of one revision note. */
export const getStudyRatings = (noteId: string): Promise<StudyRatings> =>
  apiFetch<StudyRatings>(`/evaluation/study-ratings?note=${encodeURIComponent(noteId)}`);

/** How many study ratings each lesson's notes hold; a lesson with none is left out. */
export const getStudyRatingsTally = (planVersionIds: string[]): Promise<StudyRatingsTally[]> =>
  apiFetch<StudyRatingsTally[]>(
    `/evaluation/study-ratings/tally?${planVersionIds
      .map((id) => `plan_version_id=${encodeURIComponent(id)}`)
      .join("&")}`
  );

/** Who rated the lesson in the study: every set returned, and the note or learner it rated. */
export const getStudyRatedSets = (planVersionId: string): Promise<RatedSet[]> =>
  apiFetch<RatedSet[]>(
    `/evaluation/study-ratings/sets?plan_version_id=${encodeURIComponent(planVersionId)}`
  );

/** The rating instrument the study's raters used. */
export const getStudyInstrument = (): Promise<StudyInstrument> =>
  apiFetch<StudyInstrument>("/evaluation/study-ratings/instrument");
