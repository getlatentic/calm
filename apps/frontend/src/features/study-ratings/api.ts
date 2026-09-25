import { apiFetch } from "@/shared/api/client";

import {
  LessonResults,
  RaterSchedule,
  StudyInstrument,
  StudyRatings,
  StudyRatingsTally,
} from "./types";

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

/** Who rated the lesson in the study, set by set, and which lessons Part 2 compared. */
export const getStudyRaterSchedule = (planVersionId: string): Promise<RaterSchedule> =>
  apiFetch<RaterSchedule>(
    `/evaluation/study-ratings/schedule?plan_version_id=${encodeURIComponent(planVersionId)}`
  );

/** The lesson's study ratings described: Part 1 means by condition, Part 2 choices counted. */
export const getStudyLessonResults = (planVersionId: string): Promise<LessonResults> =>
  apiFetch<LessonResults>(
    `/evaluation/study-ratings/results?plan_version_id=${encodeURIComponent(planVersionId)}`
  );

/** The rating instrument the study's raters used. */
export const getStudyInstrument = (): Promise<StudyInstrument> =>
  apiFetch<StudyInstrument>("/evaluation/study-ratings/instrument");
