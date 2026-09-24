import { describe, expect, it } from "vitest";

import { LessonMaterialState, materialStatus } from "./status";
import { LessonNoteDraft } from "./types";

const state = (
  overrides: Partial<LessonMaterialState> = {},
): LessonMaterialState => ({
  experimentId: "E-1",
  planVersionId: "LPV-1",
  reviewPack: { ready: false, approved: false, artefactId: null },
  classTest: { ready: false, sent: false },
  ...overrides,
});

const draft = (
  review_status: LessonNoteDraft["review_status"],
): LessonNoteDraft =>
  ({ artefact_id: "A-1", review_status, version: 1 }) as LessonNoteDraft;

describe("materialStatus", () => {
  it("reads the review pack from the lesson's readiness", () => {
    expect(materialStatus("post_class_review_pack", state(), null).label).toBe(
      "Not created",
    );
    const ready = state({
      reviewPack: { ready: true, approved: false, artefactId: "A" },
    });
    expect(materialStatus("post_class_review_pack", ready, null).label).toBe(
      "Awaiting your review",
    );
    const approved = state({
      reviewPack: { ready: true, approved: true, artefactId: "A" },
    });
    expect(
      materialStatus("post_class_review_pack", approved, null).variant,
    ).toBe("success");
  });

  it("treats sending the class test as the teacher's decision", () => {
    expect(
      materialStatus(
        "diagnostic",
        state({ classTest: { ready: true, sent: false } }),
        null,
      ).label,
    ).toBe("Ready to send");
    expect(
      materialStatus(
        "diagnostic",
        state({ classTest: { ready: true, sent: true } }),
        null,
      ).label,
    ).toBe("Sent to students");
  });

  it("follows the latest lesson-note draft", () => {
    expect(materialStatus("lesson_note_draft", state(), null).label).toBe(
      "Not created",
    );
    expect(
      materialStatus("lesson_note_draft", state(), draft("pending")).label,
    ).toBe("Awaiting your review");
    expect(
      materialStatus("lesson_note_draft", state(), draft("approved")).label,
    ).toBe("Approved");
  });

  it("shows a kind the page does not know yet as not created", () => {
    expect(materialStatus("worksheet", state(), null).label).toBe(
      "Not created",
    );
  });
});
