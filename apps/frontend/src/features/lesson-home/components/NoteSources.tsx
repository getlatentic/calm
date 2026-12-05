import type { ContentSummary } from "@/features/content/types";

import { useStudySources } from "@/features/class-evidence/hooks/useStudyResults";
import { PlanSourcePicker } from "@/features/lesson-plan/components/PlanSourcePicker";
import { MutedText } from "@/shared/components/ui/Text";
import { assertNever } from "@/shared/lib/assertNever";

import type { ReuseLessonNote } from "../hooks/useReuseLessonNote";

import { resolveEvaluationNotes } from "../lib/evaluationNotesView";
import { NoteChoice, NoteChoices } from "./NoteChoices";

const day = (iso: null | string): string => (iso ? iso.slice(0, 10) : "");

const approvalHint = (note: ContentSummary): string => (note.review_status === "approved" ? "Approved" : "Not approved");

function Notes({
  notes,
  chosen,
  onChoose,
}: {
  chosen: null | string;
  notes: ContentSummary[];
  onChoose: (id: string) => void;
}) {
  if (notes.length === 0)
    {return <MutedText>That lesson has no lesson note yet.</MutedText>;}
  return (
    <NoteChoices chosen={chosen} legend="Its lesson note" onChoose={onChoose}>
      {notes.map((note) => (
        <NoteChoice
          key={note.id}
          hint={approvalHint(note)}
          id={note.id}
          title={`Lesson note · version ${note.version} · ${day(note.created_at)}`}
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
  chosen: null | string;
  lessonPeriodId: string;
  onChoose: (id: string) => void;
}) {
  const sources = useStudySources(lessonPeriodId, true);
  const view = resolveEvaluationNotes(sources.data, sources.isLoading);
  switch (view.kind) {
    case "choices":
      return (
        <NoteChoices
          chosen={chosen}
          legend="The evaluation's lesson"
          onChoose={onChoose}
        >
          {view.choices.map((choice) => (
            <NoteChoice
              key={choice.planVersionId}
              hint="Its note has every step of this plan"
              id={choice.noteId}
              title={choice.title}
            />
          ))}
        </NoteChoices>
      );
    case "loading":
      return null;
    case "none":
      return (
        <MutedText>
          None of the evaluation&apos;s lessons has a lesson note that fits this
          plan&apos;s steps.
        </MutedText>
      );
    default:
      return assertNever(view);
  }
}

/** Where the note comes from, and the notes to choose among there. */
export function NoteSources({ reuse, lessonPeriodId }: { lessonPeriodId: string; reuse: ReuseLessonNote; }) {
  const { origin, hasSourceLesson, notes, chosen } = reuse;
  switch (origin) {
    case "evaluation":
      return <EvaluationNotes chosen={chosen} lessonPeriodId={lessonPeriodId} onChoose={reuse.chooseEvaluationNote} />;
    case "lesson":
      return (
        <>
          <PlanSourcePicker allowFile={false} exceptLessonId={lessonPeriodId} onChange={reuse.chooseSource} />
          {hasSourceLesson && <Notes chosen={chosen} notes={notes} onChoose={reuse.chooseNote} />}
        </>
      );
    default:
      return assertNever(origin);
  }
}
