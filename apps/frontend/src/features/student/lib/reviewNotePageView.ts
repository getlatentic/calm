import type { ReviewNoteManifest } from "@/features/student/api/reviewNote";

export type ReviewNotePageView =
  | { kind: "noNoteChosen" }
  | { kind: "loading" }
  | { kind: "failed" }
  | { kind: "ready"; artefactId: string; manifest: ReviewNoteManifest };

/** What the revision note page shows, from the note named in the address and how its load went. */
export function resolveReviewNotePage(load: {
  artefactId: string | null;
  isLoading: boolean;
  isError: boolean;
  manifest: ReviewNoteManifest | undefined;
}): ReviewNotePageView {
  if (!load.artefactId) return { kind: "noNoteChosen" };
  if (load.isLoading) return { kind: "loading" };
  if (load.isError || !load.manifest) return { kind: "failed" };
  return { kind: "ready", artefactId: load.artefactId, manifest: load.manifest };
}
