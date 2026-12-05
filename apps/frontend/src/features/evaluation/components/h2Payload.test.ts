import { describe, expect, it } from "vitest";

import { H2PacketDetail } from "../types";
import { candidate, COMPLETE_DRAFT, drafts, section } from "./h2PacketFixture";
import { h2FormDefaults, liveDraft, toScorePayload, withLiveSection } from "./h2Payload";

const A = candidate("A", 0);
const B = candidate("B", 1);

describe("liveDraft", () => {
  it("keeps the accumulated dimensions the watch has not touched", () => {
    const accumulated = drafts({ s0: COMPLETE_DRAFT }, {});
    const live = liveDraft(accumulated, { c0: { s0: { challenge_calibration: 1 } } }, "c0", "s0");
    expect(live.challenge_calibration).toBe(1);
    expect(live.learner_state_suitability).toBe(4);
  });

  it("is the accumulated draft when nothing is watched", () => {
    expect(liveDraft(drafts({ s0: COMPLETE_DRAFT }, {}), undefined, "c0", "s0")).toEqual(
      COMPLETE_DRAFT
    );
  });
});

describe("withLiveSection", () => {
  it("replaces one section for every candidate and leaves the input alone", () => {
    const accumulated = drafts({ s0: {}, s1: COMPLETE_DRAFT }, { s0: {}, s1: COMPLETE_DRAFT });
    const watched = {
      c0: { s0: { challenge_calibration: 2 as const } },
      c1: { s0: { challenge_calibration: 5 as const } },
    };
    const next = withLiveSection(accumulated, watched, [A, B], "s0");
    expect(next.c0.s0.challenge_calibration).toBe(2);
    expect(next.c1.s0.challenge_calibration).toBe(5);
    expect(next.c1.s1).toEqual(COMPLETE_DRAFT);
    expect(accumulated.c0.s0).toEqual({});
  });
});

describe("toScorePayload", () => {
  it("sends one row per section per candidate, with N/A as null", () => {
    const sections = [section("SEC-1"), section("SEC-2")];
    const all = drafts(
      { s0: COMPLETE_DRAFT, s1: { ...COMPLETE_DRAFT, misconception_support: 3 } },
      { s0: COMPLETE_DRAFT, s1: COMPLETE_DRAFT }
    );
    const payload = toScorePayload(sections, [A, B], all);
    expect(payload.map((row) => row.candidate_id)).toEqual(["CAND-A", "CAND-B"]);
    expect(payload[0].section_scores.map((row) => row.section_id)).toEqual(["SEC-1", "SEC-2"]);
    expect(payload[0].section_scores[0].misconception_support).toBeNull();
    expect(payload[0].section_scores[1].misconception_support).toBe(3);
    expect(payload[1].section_scores[0].objective_preservation).toBe(4);
  });
});

describe("h2FormDefaults", () => {
  it("fills the comments from the saved rating, else empty", () => {
    const seed = drafts({}, {});
    const saved = {
      existing_rating: { notes: { strengths: "Good" } },
    } as unknown as H2PacketDetail;
    expect(h2FormDefaults(saved, seed).notes).toEqual({
      strengths: "Good",
      concerns: "",
      recommendation: "",
    });
    expect(h2FormDefaults({} as H2PacketDetail, seed).notes.strengths).toBe("");
  });
});
