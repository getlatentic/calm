import { ReviewNoteSection } from "@calm/react";

import { apiFetch, apiFetchBlob } from "@/shared/api/client";

/** A student's rendered revision note (the post-class review pack manifest). */
export type ReviewNoteManifest = {
  artefact_id: string;
  grade?: null | string;
  plan_version_id: string;
  steps: ReviewNoteSection[];
  subject?: null | string;
  subtopic?: null | string;
  term?: null | string;
  topic?: null | string;
  week?: null | number;
};

/** Fetch a revision note by artefact id. */
export const fetchReviewNote = (artefactId: string) =>
  apiFetch<{ manifest: ReviewNoteManifest }>(
    `/artefacts/post-class-review-packs/${artefactId}`,
  ).then((response) => response.manifest);

/** Fetch the server-rendered PDF of a revision note (WeasyPrint), with its filename. */
export const fetchReviewNotePdf = async (
  artefactId: string,
): Promise<{ blob: Blob; filename: string }> => {
  const { blob, response } = await apiFetchBlob(
    `/artefacts/post-class-review-packs/${artefactId}/pack.pdf`,
  );
  const disposition = response.headers.get("Content-Disposition") ?? "";
  const filename = /filename="?([^"]+)"?/.exec(disposition)?.[1] ?? "review-note.pdf";
  return { blob, filename };
};
