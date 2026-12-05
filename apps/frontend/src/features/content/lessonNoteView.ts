import type { Origin } from "./types";

/** What the lesson note section shows: loading, no note, or the note with its summary. */
export type LessonNoteView<Summary, Manifest> =
  { kind: "loading" } | { kind: "missing" } | { kind: "ready"; manifest: Manifest; summary: Summary };

export function lessonNoteView<Summary, Manifest>(
  summary: Summary | undefined,
  manifest: Manifest | undefined,
  isLoading: boolean,
): LessonNoteView<Summary, Manifest> {
  if (isLoading) {
    return { kind: "loading" };
  }
  if (!summary || !manifest) {
    return { kind: "missing" };
  }
  return { kind: "ready", summary, manifest };
}

const FROM: Record<Origin, string> = {
  teacher: "written by the teacher",
  study_record: "from the study's record",
  generated: "drafted by the app",
};

/** The line under the note's label: what it holds, where it came from, and whether it is approved. */
export function noteSummaryLine(origin: null | Origin | undefined, approved: boolean): string {
  const from = origin ? `, ${FROM[origin]}` : "";
  return `The subject content each step teaches${from}${approved ? "" : " (not yet approved)"}.`;
}
