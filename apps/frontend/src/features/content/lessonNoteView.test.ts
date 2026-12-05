import { describe, expect, it } from "vitest";

import { lessonNoteView, noteSummaryLine } from "./lessonNoteView";

describe("lessonNoteView", () => {
  it("is loading while it loads", () => {
    expect(lessonNoteView({}, {}, true)).toEqual({ kind: "loading" });
  });
  it("is missing without a summary or a manifest", () => {
    expect(lessonNoteView(undefined, {}, false)).toEqual({ kind: "missing" });
    expect(lessonNoteView({}, undefined, false)).toEqual({ kind: "missing" });
  });
  it("is ready with both", () => {
    expect(lessonNoteView({ a: 1 }, { b: 2 }, false)).toEqual({ kind: "ready", summary: { a: 1 }, manifest: { b: 2 } });
  });
});

describe("noteSummaryLine", () => {
  it("says where the note came from and whether it is approved", () => {
    expect(noteSummaryLine("teacher", true)).toBe("The subject content each step teaches, written by the teacher.");
    expect(noteSummaryLine("generated", false)).toBe(
      "The subject content each step teaches, drafted by the app (not yet approved).",
    );
    expect(noteSummaryLine("study_record", true)).toContain("from the study's record");
  });
  it("leaves the origin out when there is none", () => {
    expect(noteSummaryLine(undefined, false)).toBe("The subject content each step teaches (not yet approved).");
  });
});
