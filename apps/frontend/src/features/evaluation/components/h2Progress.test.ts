import { describe, expect, it } from "vitest";

import {
  candidate,
  COMPLETE_DRAFT,
  drafts,
  PARTIAL_DRAFT,
  section,
} from "./h2PacketFixture";
import {
  completion,
  firstUnratedIndex,
  initiallyRevealed,
  isSectionAllRated,
  missingSectionNames,
  nextStepIndex,
  nextStepLabel,
  orderedCandidates,
  previousStepIndex,
  sectionRowTitle,
  stepAt,
} from "./h2Progress";
import { H2PacketDetail } from "../types";

const A = candidate("A", 0);
const B = candidate("B", 1);
const SECTIONS = [section("SEC-1"), section("SEC-2")];

describe("orderedCandidates", () => {
  it("sorts by display order without changing the packet", () => {
    const detail = { candidates: [B, A] } as H2PacketDetail;
    expect(orderedCandidates(detail).map((c) => c.label)).toEqual(["Candidate A", "Candidate B"]);
    expect(detail.candidates[0]).toBe(B);
  });
});

describe("isSectionAllRated", () => {
  it("needs every candidate's draft complete", () => {
    const both = drafts({ s0: COMPLETE_DRAFT }, { s0: COMPLETE_DRAFT });
    const one = drafts({ s0: COMPLETE_DRAFT }, { s0: PARTIAL_DRAFT });
    expect(isSectionAllRated([A, B], both, "s0")).toBe(true);
    expect(isSectionAllRated([A, B], one, "s0")).toBe(false);
  });
});

describe("firstUnratedIndex", () => {
  it("resumes at the first section not fully rated", () => {
    const seed = drafts(
      { s0: COMPLETE_DRAFT, s1: PARTIAL_DRAFT },
      { s0: COMPLETE_DRAFT, s1: COMPLETE_DRAFT }
    );
    expect(firstUnratedIndex(SECTIONS, [A, B], seed)).toBe(1);
  });

  it("starts at the first section when all are rated", () => {
    const seed = drafts(
      { s0: COMPLETE_DRAFT, s1: COMPLETE_DRAFT },
      { s0: COMPLETE_DRAFT, s1: COMPLETE_DRAFT }
    );
    expect(firstUnratedIndex(SECTIONS, [A, B], seed)).toBe(0);
  });
});

describe("initiallyRevealed", () => {
  it("reveals a section once any candidate has started it", () => {
    const seed = drafts({ s0: PARTIAL_DRAFT, s1: {} }, { s0: {}, s1: {} });
    expect(initiallyRevealed(SECTIONS, [A, B], seed)).toEqual({ "SEC-1": true, "SEC-2": false });
  });
});

describe("steps", () => {
  it("is a section while one remains, then the final step", () => {
    expect(stepAt(SECTIONS, 1)).toMatchObject({ kind: "section", index: 1 });
    expect(stepAt(SECTIONS, 2)).toEqual({ kind: "final" });
    expect(stepAt([], 0)).toEqual({ kind: "final" });
  });

  it("moves within the first section and the final step", () => {
    expect(nextStepIndex(0, 2)).toBe(1);
    expect(nextStepIndex(2, 2)).toBe(2);
    expect(previousStepIndex(1)).toBe(0);
    expect(previousStepIndex(0)).toBe(0);
  });

  it("offers to finalize on the last section only", () => {
    expect(nextStepLabel(0, 2)).toBe("Next section");
    expect(nextStepLabel(1, 2)).toBe("Finalize rating");
  });
});

describe("completion", () => {
  it("counts rated sections and names the missing ones", () => {
    const seed = drafts(
      { s0: COMPLETE_DRAFT, s1: PARTIAL_DRAFT },
      { s0: COMPLETE_DRAFT, s1: COMPLETE_DRAFT }
    );
    const result = completion(SECTIONS, [A, B], seed);
    expect(result.ratedCount).toBe(1);
    expect(result.missing.map((s) => s.section_id)).toEqual(["SEC-2"]);
    expect(result.isComplete).toBe(false);
  });
});

describe("section names", () => {
  it("titles a row by its title, else by its position", () => {
    expect(sectionRowTitle(section("S", { title: "Fractions" }), 0)).toBe("Fractions");
    expect(sectionRowTitle(section("S"), 2)).toBe("Section 3");
  });

  it("names a missing section by title, objective, then id", () => {
    const missing = [
      section("S1", { title: "Title", objective_text: "Obj" }),
      section("S2", { objective_text: "Obj" }),
      section("S3"),
    ];
    expect(missingSectionNames(missing)).toBe("Title, Obj, S3");
  });
});
