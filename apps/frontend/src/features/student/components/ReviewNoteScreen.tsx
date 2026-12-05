import type { ReviewNoteManifest } from "@/features/student/api/reviewNote";
import type { ReviewNotePdfExport } from "@/features/student/hooks/useReviewNotePdfExport";

import {
  ActionBar,
  BackLink,
  ErrorNote,
  Eyebrow,
  MutedText,
  PageHeading,
  PageMain,
  Title,
} from "@/features/student/components/PageParts";
import { ReviewNoteInsight } from "@/features/student/components/ReviewNoteInsight";
import { ReviewNoteWithSupport } from "@/features/student/components/ReviewNoteWithSupport";
import { noteMeta, noteTitle, pdfButtonLabel } from "@/features/student/lib/reviewNoteHeader";
import { normaliseBand } from "@/features/student/services/reviewNoteBand";
import { Button } from "@/shared/components/ui/button";
import { useRouter } from "@/shared/router";

/** A loaded revision note: its heading, the PDF export, and the note paged one section at a time. */
export function ReviewNoteScreen({
  artefactId,
  manifest,
  pdf,
}: {
  artefactId: string;
  manifest: ReviewNoteManifest;
  pdf: ReviewNotePdfExport;
}) {
  const router = useRouter();
  const lessonHref = `/learn/lesson/${manifest.plan_version_id}`;

  const title = noteTitle(manifest);
  const meta = noteMeta(manifest);
  const pdfLabel = pdfButtonLabel(pdf.downloading);
  const renderBandInsight = (band: string) => {
    const normalised = normaliseBand(band);
    return normalised ? <ReviewNoteInsight band={normalised} /> : null;
  };
  const exportPdf = () => {
    void pdf.exportPdf(artefactId);
  };

  return (
    <PageMain>
      <ActionBar>
        <BackLink href={lessonHref}>← Back to lesson</BackLink>
        <Button isLoading={pdf.downloading} size="sm" variant="outline" onClick={exportPdf}>
          {pdfLabel}
        </Button>
      </ActionBar>

      <PageHeading>
        <Eyebrow>Revision note</Eyebrow>
        <Title>{title}</Title>
        <MutedText>{meta}</MutedText>
      </PageHeading>

      {pdf.failed && <ErrorNote>We couldn&rsquo;t generate the PDF just now. Please try again.</ErrorNote>}

      <ReviewNoteWithSupport
        note={manifest}
        renderBandInsight={renderBandInsight}
        onDone={() => router.push(lessonHref)}
      />
    </PageMain>
  );
}
