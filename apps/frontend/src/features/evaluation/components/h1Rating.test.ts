import { describe, expect, it } from "vitest";

import {
  canSaveH1,
  h1DefaultValues,
  h1NotesPayload,
  h1ScoresPayload,
  h1View,
  toggled,
} from "./h1Rating";
import { EvaluationRating, H1PacketDetail } from "../types";

const rating = (extra: Partial<EvaluationRating>): EvaluationRating => ({
  rating_id: "R-1",
  evaluation_packet_id: "EP-1",
  rater_id: "RT-1",
  hypothesis: "H1",
  overall_score: 3,
  rubric_scores: {},
  ...extra,
});

const detail = (existing_rating: EvaluationRating | null = null): H1PacketDetail =>
  ({
    rubric: [
      { criterion_id: "accuracy", label: "accuracy", display_label: "Accuracy" },
      { criterion_id: "clarity", label: "clarity" },
    ],
    existing_rating,
  }) as unknown as H1PacketDetail;

describe("h1View", () => {
  it("is open until a rating exists", () => {
    expect(h1View(detail()).kind).toBe("open");
  });

  it("is locked with a score per criterion, a dash standing for a missing one", () => {
    const view = h1View(detail(rating({ rubric_scores: { accuracy: 4 } })));
    expect(view).toEqual({
      kind: "locked",
      rows: [
        { criterionId: "accuracy", label: "Accuracy", score: 4 },
        { criterionId: "clarity", label: "clarity", score: null },
      ],
    });
  });
});

describe("canSaveH1", () => {
  it("needs a whole score from 1 to 5 on every criterion", () => {
    expect(canSaveH1(detail(), { accuracy: 4, clarity: 1 })).toBe(true);
    expect(canSaveH1(detail(), { accuracy: 4 })).toBe(false);
    expect(canSaveH1(detail(), { accuracy: 4, clarity: 0 })).toBe(false);
    expect(canSaveH1(detail(), { accuracy: 4, clarity: 6 })).toBe(false);
    expect(canSaveH1(detail(), { accuracy: 4, clarity: 2.5 })).toBe(false);
    expect(canSaveH1(detail(), undefined)).toBe(false);
  });
});

describe("h1NotesPayload", () => {
  it("drops the detail of 'other' when it is not ticked", () => {
    const notes = h1NotesPayload({ major_issues: ["wrong"], major_issue_other: "text" });
    expect(notes.major_issue_other).toBeUndefined();
  });

  it("keeps the detail of 'other' while it is ticked", () => {
    const notes = h1NotesPayload({ major_issues: ["other"], major_issue_other: "text" });
    expect(notes.major_issue_other).toBe("text");
  });

  it("defaults ticked issues to none", () => {
    expect(h1NotesPayload({}).major_issues).toEqual([]);
  });
});

describe("h1ScoresPayload", () => {
  it("lists every criterion's score", () => {
    expect(
      h1ScoresPayload(detail(), { rubric_scores: { accuracy: 4, clarity: 2 }, notes: {} })
    ).toEqual({ accuracy: 4, clarity: 2 });
  });
});

describe("h1DefaultValues", () => {
  it("starts empty for a new rating", () => {
    const values = h1DefaultValues(detail());
    expect(values.rubric_scores).toEqual({ accuracy: undefined, clarity: undefined });
    expect(values.notes.major_issues).toEqual([]);
    expect(values.notes.strengths).toBe("");
  });

  it("fills from the saved rating and its notes", () => {
    const values = h1DefaultValues(
      detail(
        rating({
          rubric_scores: { accuracy: 4 },
          notes: { strengths: "ok", major_issues: ["wrong"] },
        })
      )
    );
    expect(values.rubric_scores.accuracy).toBe(4);
    expect(values.notes.strengths).toBe("ok");
    expect(values.notes.major_issues).toEqual(["wrong"]);
  });
});

describe("toggled", () => {
  it("adds a missing key and removes a present one", () => {
    expect(toggled(["a"], "b")).toEqual(["a", "b"]);
    expect(toggled(["a", "b"], "a")).toEqual(["b"]);
  });
});
