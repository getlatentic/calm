import type { ReviewNoteManifest } from "@/features/student/api/reviewNote";

export type ReviewNotePageView =
  | { artefactId: string; kind: "ready"; manifest: ReviewNoteManifest }
  | { kind: "failed" }
  | { kind: "loading" }
  | { kind: "noNoteChosen" };

/** What the revision note page shows, from the note named in the address and how its load went. */
export function resolveReviewNotePage(load: {
  artefactId: null | string;
  isError: boolean;
  isLoading: boolean;
  manifest: ReviewNoteManifest | undefined;
}): ReviewNotePageView {
  if (!load.artefactId) {
    return { kind: "noNoteChosen" };
  }
  if (load.isLoading) {
    return { kind: "loading" };
  }
  if (load.isError || !load.manifest) {
    return { kind: "failed" };
  }
  return { kind: "ready", artefactId: load.artefactId, manifest: load.manifest };
}
