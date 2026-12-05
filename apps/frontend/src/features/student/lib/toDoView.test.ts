import { describe, expect, it } from "vitest";

import type { SyllabusLesson } from "../hooks/useStudentSyllabus";
import type { LearnerToday } from "./studentLessons";

import { resolveToDoView } from "./toDoView";

const lesson = (id: string) => ({ plan_version_id: id }) as unknown as SyllabusLesson;
const today = (overrides: Partial<LearnerToday>): LearnerToday => ({
  now: null,
  notes: [],
  earlier: [],
  firstVisit: false,
  ...overrides,
});

describe("resolveToDoView", () => {
  it("has nothing to do without a lesson now, whatever else is listed", () => {
    expect(resolveToDoView(today({ notes: [lesson("n")], earlier: [lesson("e")] }))).toEqual({ kind: "nothing" });
  });

  it("carries the lesson and hides the empty sections", () => {
    const now = lesson("a");
    expect(resolveToDoView(today({ now }))).toMatchObject({
      kind: "now",
      now,
      showNotes: false,
      showEarlier: false,
      earlierCount: 0,
    });
  });

  it("shows the notes and counts the earlier tests", () => {
    const view = resolveToDoView(
      today({ now: lesson("a"), notes: [lesson("n")], earlier: [lesson("e1"), lesson("e2")] }),
    );
    expect(view).toMatchObject({ kind: "now", showNotes: true, showEarlier: true, earlierCount: 2 });
  });
});
