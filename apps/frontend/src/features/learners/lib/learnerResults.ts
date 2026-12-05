import type { LearnerLesson, LearnerTest } from "../types";

import { BAND_LABEL } from "./bands";

const RECENT = 3;

/** The learner's latest tests, oldest first, so they read left to right as time passes. */
export function recentTests(tests: LearnerTest[]): LearnerTest[] {
  return tests.slice(0, RECENT).reverse();
}

/** One line on where the scores are heading, when the tests can be compared. */
export function trendSentence(recent: LearnerTest[]): null | string {
  const first = recent[0];
  const last = recent[recent.length - 1];
  const comparable =
    recent.length >= 2 && recent.every((test) => test.correct !== null && test.out_of === first.out_of);
  if (!comparable || first.correct === null || last.correct === null) {
    return null;
  }

  const span = `over the last ${recent.length} lessons`;
  if (last.correct < first.correct) {
    return `Scores fell from ${first.correct} to ${last.correct} ${span}.`;
  }
  if (last.correct > first.correct) {
    return `Scores rose from ${first.correct} to ${last.correct} ${span}.`;
  }
  return `Scores held at ${last.correct} ${span}.`;
}

/** A score as a teacher reads it, or nothing when the test was recorded without counts. */
export function scoreText(correct: null | number, outOf: null | number): string {
  return correct === null || outOf === null ? "Taken" : `${correct} of ${outOf}`;
}

/** The score and band words for a lesson's row; empty until the learner has a band. */
export function lessonResultText(lesson: Pick<LearnerLesson, "band" | "correct" | "out_of">): {
  band: string;
  score: string;
} {
  if (!lesson.band) {
    return { score: "", band: "" };
  }
  return { score: scoreText(lesson.correct, lesson.out_of), band: BAND_LABEL[lesson.band] };
}

/** Where a lesson opens for the teacher. */
export const lessonHref = (lessonPeriodId: string): string => `/app/lessons/${encodeURIComponent(lessonPeriodId)}`;

/** Where a revision note opens for the teacher to review. */
export const noteHref = (artefactId: string): string => `/app/pack-reviews/${encodeURIComponent(artefactId)}`;

/** Where a lesson's revision note stands for the learner. */
export type RevisionNoteView =
  { kind: "approved" } | { kind: "none" } | { kind: "to_review"; noteId: string } | { kind: "waiting_for_test" };

export function revisionNoteView(lesson: Pick<LearnerLesson, "revision_note" | "revision_note_id">): RevisionNoteView {
  if (lesson.revision_note === "to_review" && lesson.revision_note_id) {
    return { kind: "to_review", noteId: lesson.revision_note_id };
  }
  if (lesson.revision_note === "approved") {
    return { kind: "approved" };
  }
  if (lesson.revision_note === "waiting_for_test") {
    return { kind: "waiting_for_test" };
  }
  return { kind: "none" };
}

const percent = (test: LearnerTest) =>
  test.correct === null || !test.out_of ? "—" : `${Math.round((test.correct / test.out_of) * 100)}%`;

/** How the score moved from the oldest to the newest of the recent tests: marks when the tests share a total, else the share right. */
export function scoreChange(recent: LearnerTest[]): string {
  if (recent.length < 2) {
    return "—";
  }
  const first = recent[0];
  const last = recent[recent.length - 1];
  const sameTotal = recent.every((test) => test.out_of === first.out_of);
  if (sameTotal) {
    return `${first.correct ?? "—"} → ${last.correct ?? "—"}`;
  }
  return `${percent(first)} → ${percent(last)}`;
}
