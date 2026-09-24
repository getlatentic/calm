import { Card } from "@/shared/components/ui/Card";

import { useContent, useLessonContent } from "../hooks/useContent";
import { currentContent } from "../status";
import { LessonNoteManifest, Origin } from "../types";
import { LessonNoteView } from "./LessonNoteView";

const FROM: Record<Origin, string> = {
  teacher: "written by the teacher",
  study_record: "from the study's record",
  generated: "drafted by the app",
};

/** The lesson's note, read only, under its plan: the subject content each step teaches. */
export function LessonNoteSection({ planVersionId }: { planVersionId: string }) {
  const lessonContent = useLessonContent(planVersionId);
  const summary = currentContent(lessonContent.data ?? [], "lesson-note");
  const note = useContent(summary?.id ?? "");

  if (lessonContent.isLoading || (summary && note.isLoading)) {
    return <p className="text-sm text-(--muted)">Loading the lesson note…</p>;
  }
  if (!summary || !note.data) {
    return (
      <Card padding="lg">
        <p className="text-sm text-(--muted)">This lesson has no lesson note.</p>
      </Card>
    );
  }
  const origin = summary.provenance.origin;
  return (
    <section className="space-y-3">
      <div className="border-b border-(--line) pb-2">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-(--muted)">
          Lesson note · read only
        </p>
        <p className="text-sm text-(--muted)">
          The subject content each step teaches{origin ? `, ${FROM[origin]}` : ""}
          {summary.review_status === "approved" ? "" : " (not yet approved)"}.
        </p>
      </div>
      <LessonNoteView manifest={note.data.content as unknown as LessonNoteManifest} />
    </section>
  );
}
