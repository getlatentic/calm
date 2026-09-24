import { apiFetch } from "@/shared/api/client";

import { StudyRatings } from "./types";

/** Every study rating of one revision note. */
export const getStudyRatings = (noteId: string): Promise<StudyRatings> =>
  apiFetch<StudyRatings>(`/evaluation/study-ratings?note=${encodeURIComponent(noteId)}`);
