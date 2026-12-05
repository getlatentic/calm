import { describe, expect, it } from "vitest";

import type { ReviewNoteManifest } from "@/features/student/api/reviewNote";

import { noteMeta, noteTitle, pdfButtonLabel } from "./reviewNoteHeader";

const note = (over: Partial<ReviewNoteManifest>) =>
  ({
    subject: "Maths",
    grade: "JSS1",
    week: 3,
    topic: "T",
    subtopic: "",
    steps: [{}],
    ...over,
  }) as unknown as ReviewNoteManifest;

describe("review note header", () => {
  it("joins subject, class, week and a singular or plural section count", () => {
    expect(noteMeta(note({}))).toBe("Maths · JSS1 · Week 3 · 1 section");
    expect(noteMeta(note({ week: null, steps: [{}, {}] as never }))).toBe("Maths · JSS1 · 2 sections");
  });

  it("titles by subtopic, then topic, then a default", () => {
    expect(noteTitle(note({ subtopic: "S" }))).toBe("S");
    expect(noteTitle(note({}))).toBe("T");
    expect(noteTitle(note({ topic: "" }))).toBe("Revision note");
  });

  it("labels the PDF button while preparing", () => {
    expect(pdfButtonLabel(true)).toBe("Preparing PDF…");
    expect(pdfButtonLabel(false)).toBe("Export to PDF");
  });
});
