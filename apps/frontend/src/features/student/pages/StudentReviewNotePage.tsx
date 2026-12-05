import { useSearchParams } from "@/shared/router";

import { NoticeText } from "@/features/student/components/PageParts";
import { ReviewNoteScreen } from "@/features/student/components/ReviewNoteScreen";
import { useReviewNote } from "@/features/student/hooks/useReviewNote";
import { useReviewNotePdfExport } from "@/features/student/hooks/useReviewNotePdfExport";
import { resolveReviewNotePage } from "@/features/student/lib/reviewNotePageView";
import { ContentSkeleton } from "@/shared/components/loading/LoadingSkeletons";
import { assertNever } from "@/shared/lib/assertNever";

/**
 * A student's personalised revision note. Shows the lesson context, then the note
 * paged one section at a time — each section carrying its own "based on your
 * assessment" insight (the band it was pitched at). "Export to PDF" downloads
 * the server-rendered PDF (the same WeasyPrint template as the C0–C4 packs).
 */
export function StudentReviewNotePage() {
  const artefactId = useSearchParams().get("artefact_id");
  const { data: manifest, isLoading, isError } = useReviewNote(artefactId);
  const pdf = useReviewNotePdfExport();
  const view = resolveReviewNotePage({ artefactId, isLoading, isError, manifest });

  switch (view.kind) {
    case "noNoteChosen":
      return <NoticeText>No revision note selected.</NoticeText>;
    case "loading":
      return <ContentSkeleton label="Loading your revision note" className="mx-auto max-w-3xl px-6 py-8" />;
    case "failed":
      return <NoticeText>We couldn&rsquo;t load your revision note right now. Please refresh in a moment.</NoticeText>;
    case "ready":
      return <ReviewNoteScreen artefactId={view.artefactId} manifest={view.manifest} pdf={pdf} />;
    default:
      return assertNever(view);
  }
}
