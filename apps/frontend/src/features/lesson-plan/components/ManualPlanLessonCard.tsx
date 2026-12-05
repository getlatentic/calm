import type { ManualPlanContext } from "../api/manualCreate";
import { AttachmentField } from "@/shared/components/ui/AttachmentField";
import { MutedText } from "@/shared/components/ui/Text";

import { lessonFacts, objectivesToMapNote } from "../lib/manualEntryView";
import { ImportFromDocument } from "./ImportFromDocument";
import { FieldLabel, ManualCard } from "./ManualFields";

/** For an experiment's plan: the lesson it is for, the document it can be imported from, and the teacher's original. */
export function ExperimentLessonSection({
  lesson,
  experimentId,
  originalDocId,
  onOriginalDoc,
  onImported,
}: {
  lesson: ManualPlanContext;
  experimentId: string;
  originalDocId: string | null;
  onOriginalDoc: (id: string | null) => void;
  onImported: () => void;
}) {
  return (
    <>
      <ManualCard spacing={1}>
        <FieldLabel>Lesson</FieldLabel>
        <h2 className="text-lg font-semibold text-foreground">
          {lesson.subtopic}
        </h2>
        <MutedText>{lessonFacts(lesson)}</MutedText>
        <MutedText>Topic: {lesson.topic}</MutedText>
        <MutedText size="xs">
          {objectivesToMapNote(lesson.curriculum_objectives.length)}
        </MutedText>
      </ManualCard>

      <ImportFromDocument
        sessionId={lesson.session_id}
        experimentId={experimentId}
        onImported={onImported}
      />

      <ManualCard spacing={2}>
        <AttachmentField
          value={originalDocId}
          kind="lesson_plan_document"
          label="Photo of the teacher's original plan (optional)"
          onChange={onOriginalDoc}
        />
      </ManualCard>
    </>
  );
}
