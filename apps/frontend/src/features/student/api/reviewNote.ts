import { apiFetch } from "@/shared/api/client";
import { ReviewNoteSection } from "@/shared/types/review-note";

/** A student's rendered review note (the post-class review pack manifest). */
export type ReviewNoteManifest = {
  artefact_id: string;
  plan_version_id: string;
  subject?: string | null;
  grade?: string | null;
  topic?: string | null;
  subtopic?: string | null;
  term?: string | null;
  week?: number | null;
  steps: ReviewNoteSection[];
};

/** Fetch a review note by artefact id. */
export const fetchReviewNote = (artefactId: string) =>
  apiFetch<{ manifest: ReviewNoteManifest }>(
    `/artefacts/post-class-review-packs/${artefactId}`,
  ).then((response) => response.manifest);
