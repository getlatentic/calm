import type { StudySource } from "@/features/class-evidence/api/studyResults";

type EvaluationNoteChoice = { noteId: string; planVersionId: string; title: string };

export type EvaluationNotesView =
  { choices: EvaluationNoteChoice[]; kind: "choices" } | { kind: "loading" } | { kind: "none" };

/** The evaluation's lessons whose approved note has a section for every step of this plan. */
export function resolveEvaluationNotes(sources: StudySource[] | undefined, isLoading: boolean): EvaluationNotesView {
  const choices = (sources ?? []).flatMap((source) =>
    source.lesson_note_id && source.note_fits
      ? [{ planVersionId: source.plan_version_id, noteId: source.lesson_note_id, title: source.lesson_title }]
      : [],
  );
  if (isLoading) {
    return { kind: "loading" };
  }
  if (choices.length === 0) {
    return { kind: "none" };
  }
  return { kind: "choices", choices };
}
