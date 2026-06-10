"use client";

import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";

import { Button } from "@/shared/components/ui/Button";
import { ReviewNoteReader } from "@/shared/components/renderer/ReviewNoteReader";
import { ReviewNoteSections } from "@/shared/components/renderer/ReviewNoteSections";

import { ReviewNoteInsight } from "@/features/student/components/ReviewNoteInsight";
import { useReviewNote } from "@/features/student/hooks/useReviewNote";
import { ReviewNoteManifest } from "@/features/student/api/reviewNote";
import { noteBand } from "@/features/student/services/reviewNoteBand";

/** Header line for a review note: lesson title + subject · class · week · sections. */
function noteMeta(manifest: ReviewNoteManifest): string {
  return [
    manifest.subject,
    manifest.grade,
    manifest.week ? `Week ${manifest.week}` : null,
    `${manifest.steps.length} section${manifest.steps.length === 1 ? "" : "s"}`,
  ]
    .filter(Boolean)
    .join(" · ");
}

/**
 * A student's personalised review note. Shows the lesson context, an insight
 * banner explaining how the note was pitched to their assessment, then the note
 * itself — paged one section at a time on screen, and laid out in full for the
 * "Export to PDF" output (the same clean format as the teacher's class note,
 * minus any review internals).
 */
export function StudentReviewNotePage() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const artefactId = searchParams.get("artefact_id");
  const { data: manifest, isLoading, isError } = useReviewNote(artefactId);

  if (!artefactId) {
    return <p className="mx-auto max-w-3xl px-6 py-8 text-sm text-(--muted)">No review note selected.</p>;
  }
  if (isLoading) {
    return <p className="mx-auto max-w-3xl px-6 py-8 text-sm text-(--muted)">Loading your review note…</p>;
  }
  if (isError || !manifest) {
    return (
      <p className="mx-auto max-w-3xl px-6 py-8 text-sm text-(--muted)">
        We couldn&rsquo;t load your review note right now. Please refresh in a moment.
      </p>
    );
  }

  const band = noteBand(manifest.steps);
  const lessonHref = `/research/student/lesson/${manifest.plan_version_id}`;

  const header = (
    <header className="space-y-1">
      <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-(--accent-deep)">
        Review note
      </p>
      <h1 className="text-2xl font-semibold text-(--ink)">
        {manifest.subtopic || manifest.topic || "Review note"}
      </h1>
      <p className="text-sm text-(--muted)">{noteMeta(manifest)}</p>
    </header>
  );

  const insight = band ? <ReviewNoteInsight band={band} /> : null;

  return (
    <main>
      {/* On-screen reader (hidden from the printed PDF). */}
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-5 px-6 py-8">
        <div className="flex items-center justify-between gap-3">
          <Link href={lessonHref} className="text-sm text-(--accent-deep) hover:underline">
            ← Back to lesson
          </Link>
          <Button variant="outline" size="sm" onClick={() => window.print()}>
            Export to PDF
          </Button>
        </div>
        {header}
        {insight}
        <ReviewNoteReader
          sections={manifest.steps}
          onDone={() => router.push(lessonHref)}
        />
      </div>

      {/* Full note for the printed PDF — same clean format, no review internals. */}
      <div className="print-root mx-auto w-full max-w-3xl px-6 py-8">
        <div className="flex flex-col gap-5">
          {header}
          {insight}
          <ReviewNoteSections sections={manifest.steps} showBand={false} />
        </div>
      </div>
    </main>
  );
}
