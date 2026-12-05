import type { ContentSummary } from "@/features/content/types";
import { useStudySources } from "@/features/class-evidence/hooks/useStudyResults";
import { PlanSourcePicker } from "@/features/lesson-plan/components/PlanSourcePicker";
import { MutedText } from "@/shared/components/ui/Text";
import { assertNever } from "@/shared/lib/assertNever";

import type { ReuseLessonNote } from "../hooks/useReuseLessonNote";
import { resolveEvaluationNotes } from "../lib/evaluationNotesView";
import { NoteChoice, NoteChoices } from "./NoteChoices";

const day = (iso: string | null): string => (iso ? iso.slice(0, 10) : "");

const approvalHint = (note: ContentSummary): string => (note.review_status === "approved" ? "Approved" : "Not approved");

function Notes({
  notes,
  chosen,
  onChoose,
}: {
  notes: ContentSummary[];
  chosen: string | null;
  onChoose: (id: string) => void;
}) {
  if (notes.length === 0)
    {return <MutedText>That lesson has no lesson note yet.</MutedText>;}
  return (
    <NoteChoices legend="Its lesson note" chosen={chosen} onChoose={onChoose}>
      {notes.map((note) => (
        <NoteChoice
          key={note.id}
          id={note.id}
          title={`Lesson note · version ${note.version} · ${day(note.created_at)}`}
          hint={approvalHint(note)}
        />
      ))}
    </NoteChoices>
  );
}

/** The evaluation's lessons whose approved note has a section for every step of this plan. */
function EvaluationNotes({
  lessonPeriodId,
  chosen,
  onChoose,
}: {
  lessonPeriodId: string;
  chosen: string | null;
  onChoose: (id: string) => void;
}) {
  const sources = useStudySources(lessonPeriodId, true);
  const view = resolveEvaluationNotes(sources.data, sources.isLoading);
  switch (view.kind) {
    case "loading":
      return null;
    case "none":
      return (
        <MutedText>
          None of the evaluation&apos;s lessons has a lesson note that fits this
          plan&apos;s steps.
        </MutedText>
      );
    case "choices":
      return (
        <NoteChoices
          legend="The evaluation's lesson"
          chosen={chosen}
          onChoose={onChoose}
        >
          {view.choices.map((choice) => (
            <NoteChoice
              key={choice.planVersionId}
              id={choice.noteId}
              title={choice.title}
              hint="Its note has every step of this plan"
            />
          ))}
        </NoteChoices>
      );
    default:
      return assertNever(view);
  }
}

/** Where the note comes from, and the notes to choose among there. */
export function NoteSources({ reuse, lessonPeriodId }: { reuse: ReuseLessonNote; lessonPeriodId: string }) {
  const { origin, hasSourceLesson, notes, chosen } = reuse;
  switch (origin) {
    case "lesson":
      return (
        <>
          <PlanSourcePicker allowFile={false} exceptLessonId={lessonPeriodId} onChange={reuse.chooseSource} />
          {hasSourceLesson && <Notes notes={notes} chosen={chosen} onChoose={reuse.chooseNote} />}
        </>
      );
    case "evaluation":
      return <EvaluationNotes lessonPeriodId={lessonPeriodId} chosen={chosen} onChoose={reuse.chooseEvaluationNote} />;
    default:
      return assertNever(origin);
  }
}
