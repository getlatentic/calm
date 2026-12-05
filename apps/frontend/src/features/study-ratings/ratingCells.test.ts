import { describe, expect, it } from "vitest";

import type { ComparativeJudgement, CriterionScore, RatingDocument } from "./types";

import { judgementCell, raterColumns, raterSetView, scoreCell } from "./ratingCells";

describe("raterColumns", () => {
  it("names raters, falling back to the id", () => {
    expect(raterColumns(["r1", "r2"], new Map([["r1", "Rater One"]]))).toEqual(["Rater One", "r2"]);
  });
});

describe("scoreCell", () => {
  it("shows the score out of five, or a dash", () => {
    expect(scoreCell({ score: 4, comment: "ok" } as CriterionScore)).toEqual({
      verdict: "4 / 5",
      title: undefined,
      comment: "ok",
    });
    expect(scoreCell(undefined)).toEqual({ verdict: "—", title: undefined, comment: null });
  });
});

describe("judgementCell", () => {
  it("labels the favoured note and keeps the letters in the title", () => {
    const judgement = {
      choice: "A clearly",
      shown_as: "A",
      favoured_condition: "P1",
      comment: null,
    } as ComparativeJudgement;
    expect(judgementCell(judgement)).toEqual({ verdict: "P1, clearly", title: "A clearly (P1 was A)", comment: null });
    expect(judgementCell(undefined).verdict).toBe("—");
  });
});

describe("raterSetView", () => {
  const document = {
    rater_name: "Rater",
    shown_as: "B",
    state: "partial",
    date_completed: "2026-01-02",
    closing_comment: "fine",
  } as RatingDocument;

  it("joins pairing and date, and names a shortfall", () => {
    expect(raterSetView(document)).toEqual({
      name: "Rater",
      detail: " · A: P0 · B: P1 · 2026-01-02",
      shortfall: "partly answered",
      closingComment: "fine",
    });
  });

  it("has no detail or shortfall for a complete unpaired set", () => {
    expect(raterSetView({ ...document, shown_as: null, state: "complete", date_completed: null })).toMatchObject({
      detail: "",
      shortfall: null,
    });
  });
});
