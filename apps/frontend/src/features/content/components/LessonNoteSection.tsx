import { Card, CardContent } from "@/shared/components/ui/card";
import type { LessonStepStructured } from "@calm/react";

import { useLessonNote } from "../hooks/useLessonNote";
import { Origin } from "@/features/content/types";
import { LessonNoteView } from "@calm/react";
import { ContentSkeleton } from "@/shared/components/loading/LoadingSkeletons";

const FROM: Record<Origin, string> = {
  teacher: "written by the teacher",
  study_record: "from the study's record",
  generated: "drafted by the app",
};

/** The lesson's note, read only, under its plan: the subject content each step teaches. */
export function LessonNoteSection({
  planVersionId,
  steps,
}: {
  planVersionId: string;
  /** The plan's steps, to show the note as the teacher prepares it. */
  steps?: LessonStepStructured[];
}) {
  const { summary, manifest, isLoading } = useLessonNote(planVersionId);

  if (isLoading) {
    return <ContentSkeleton label="Loading the lesson note" />;
  }
  if (!summary || !manifest) {
    return (
      <Card><CardContent>
        <p className="text-sm text-muted-foreground">
          This lesson has no lesson note.
        </p>
      </CardContent></Card>
    );
  }
  const origin = summary.provenance.origin;
  return (
    <section className="space-y-3">
      <div className="border-b border-border pb-2">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
          Lesson note · read only
        </p>
        <p className="text-sm text-muted-foreground">
          The subject content each step teaches
          {origin ? `, ${FROM[origin]}` : ""}
          {summary.review_status === "approved" ? "" : " (not yet approved)"}.
        </p>
      </div>
      <LessonNoteView manifest={manifest} steps={steps} />
    </section>
  );
}
