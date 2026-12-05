import type { LessonStepStructured } from "@calm/react";
import type { ReactElement } from "react";

import { LessonNoteView } from "@calm/react";

import { ContentSkeleton } from "@/shared/components/loading/LoadingSkeletons";
import { Card, CardContent } from "@/shared/components/ui/card";
import { assertNever } from "@/shared/lib/assertNever";

import { useLessonNote } from "../hooks/useLessonNote";
import { lessonNoteView, noteSummaryLine } from "../lessonNoteView";
import { NoteHeader, NoteLabel, NoteSectionLayout, NoteSummary } from "./LessonNoteParts";

/** The lesson's note, read only, under its plan: the subject content each step teaches. */
export function LessonNoteSection({
  planVersionId,
  steps,
}: {
  planVersionId: string;
  /** The plan's steps, to show the note as the teacher prepares it. */
  steps?: LessonStepStructured[];
}): ReactElement {
  const { summary, manifest, isLoading } = useLessonNote(planVersionId);
  const view = lessonNoteView(summary, manifest, isLoading);
  switch (view.kind) {
    case "loading":
      return <ContentSkeleton label="Loading the lesson note" />;
    case "missing":
      return (
        <Card>
          <CardContent>
            <NoteSummary>This lesson has no lesson note.</NoteSummary>
          </CardContent>
        </Card>
      );
    case "ready": {
      const approved = view.summary.review_status === "approved";
      const summaryLine = noteSummaryLine(view.summary.provenance.origin, approved);
      return (
        <NoteSectionLayout>
          <NoteHeader>
            <NoteLabel>Lesson note · read only</NoteLabel>
            <NoteSummary>{summaryLine}</NoteSummary>
          </NoteHeader>
          <LessonNoteView manifest={view.manifest} steps={steps} />
        </NoteSectionLayout>
      );
    }
    default:
      return assertNever(view);
  }
}
