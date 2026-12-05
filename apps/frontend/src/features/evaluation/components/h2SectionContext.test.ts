import { describe, expect, it } from "vitest";

import { section } from "./h2PacketFixture";
import {
  firstMasteredSection,
  learnerProfileText,
  objectiveMisconception,
  objectiveText,
} from "./h2SectionContext";
import { H2PacketDetail } from "../types";

const detail = (extra: Partial<H2PacketDetail> = {}): H2PacketDetail => ({
  evaluation_packet_id: "EP",
  packet_code: "H2-1",
  hypothesis: "H2",
  status: "assigned",
  objectives: [{ lesson_objective_id: "lop01", objective_text: "From the packet" }],
  focal_learner: { focal_case_type: "partial", mastered_sections: [] },
  candidates: [],
  sections: [],
  rubric: [],
  ...extra,
});

describe("objectiveText", () => {
  it("prefers the packet objective, then the section's, then a fallback", () => {
    expect(objectiveText(detail(), section("S", { objective_text: "Section" }))).toBe(
      "From the packet"
    );
    expect(
      objectiveText(
        detail({ objectives: [] }),
        section("S", { objective_text: "Section" })
      )
    ).toBe("Section");
    expect(objectiveText(detail({ objectives: [] }), section("S"))).toBe("Objective unavailable");
  });
});

describe("objectiveMisconception", () => {
  it("reads the misconception recorded for the section's objective only", () => {
    const withStates = detail({
      focal_learner: {
        focal_case_type: "partial",
        mastered_sections: [],
        objective_states: [
          { lesson_objective_id: "other", misconception_description: "Not this one" },
          { lesson_objective_id: "lop01", misconception_description: "Adds denominators" },
        ],
      },
    });
    expect(objectiveMisconception(withStates, section("S"))).toBe("Adds denominators");
    expect(objectiveMisconception(detail(), section("S"))).toBeNull();
  });
});

describe("firstMasteredSection", () => {
  it("is null until a section is mastered", () => {
    expect(firstMasteredSection(detail())).toBeNull();
  });
});

describe("learnerProfileText", () => {
  it("appends the traits after the summary", () => {
    const summary = learnerProfileText(detail(), []);
    expect(learnerProfileText(detail(), [{ key: "pace", value: "slow" }])).toBe(
      `${summary} · pace: slow`
    );
  });
});
