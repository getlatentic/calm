import { expect, it } from "vitest";

import type { StudySource } from "@/features/class-evidence/api/studyResults";

import { resolveEvaluationNotes } from "./evaluationNotesView";

const source = (id: string, noteId: null | string, noteFits: boolean): StudySource => ({
  plan_version_id: `pv${id}`,
  lesson_title: `Lesson ${id}`,
  learners: 1,
  fits: true,
  lesson_note_id: noteId,
  note_fits: noteFits,
});

it("waits while loading, whatever is held", () => {
  expect(resolveEvaluationNotes(undefined, true)).toEqual({ kind: "loading" });
  expect(resolveEvaluationNotes([source("1", "n1", true)], true)).toEqual({ kind: "loading" });
});

it("has none when nothing has loaded or no note fits", () => {
  expect(resolveEvaluationNotes(undefined, false)).toEqual({ kind: "none" });
  expect(resolveEvaluationNotes([source("1", null, true), source("2", "n2", false)], false)).toEqual({ kind: "none" });
});

it("offers only the lessons whose note exists and fits, in order", () => {
  const view = resolveEvaluationNotes(
    [source("1", "n1", true), source("2", "n2", false), source("3", "n3", true)],
    false,
  );
  expect(view).toEqual({
    kind: "choices",
    choices: [
      { planVersionId: "pv1", noteId: "n1", title: "Lesson 1" },
      { planVersionId: "pv3", noteId: "n3", title: "Lesson 3" },
    ],
  });
});
