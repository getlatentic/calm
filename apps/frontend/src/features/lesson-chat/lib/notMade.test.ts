import { describe, expect, it } from "vitest";

import type { ContentTypeInfo } from "@/features/content/types";

import type { Material } from "./attachments";

import { makeLabel, makeRequest, notMade, toMake } from "./notMade";

const info = (type: string, label: string, over: Partial<ContentTypeInfo> = {}): ContentTypeInfo =>
  ({
    type,
    label,
    audience: "teacher",
    engine: "builtin",
    made_from_a_plan_version: true,
    retired: false,
    generators: [],
    ...over,
  }) as ContentTypeInfo;

const made = (type: string): Material => ({
  contentId: `AT-${type}`,
  type,
  label: type,
  approvedVersion: null,
  newestVersion: 1,
  status: "pending",
});

describe("notMade", () => {
  const types = [
    info("exam-questions", "Exam questions"),
    info("slide-deck", "Slides"),
    info("lesson-note", "Lesson note"),
    info("lesson-plan", "Lesson plan", { made_from_a_plan_version: false }),
    info("old-sheet", "Old sheet", { retired: true }),
    info("slide-deck-engine", "Slides (engine)"),
  ];

  it("lists the materials the lesson can have and has not, in the order a teacher meets them", () => {
    expect(notMade(types, [made("slide-deck")]).map((t) => t.type)).toEqual([
      "lesson-note",
      "exam-questions",
    ]);
  });

  it("leaves out the plan itself, a retired type and an engine variant", () => {
    const left = notMade(types, []).map((t) => t.type);
    expect(left).not.toContain("lesson-plan");
    expect(left).not.toContain("old-sheet");
    expect(left).not.toContain("slide-deck-engine");
  });

  it("is empty once every material is made", () => {
    const all = ["lesson-note", "slide-deck", "exam-questions"].map(made);
    expect(notMade(types, all)).toEqual([]);
  });
});

describe("makeLabel", () => {
  it("says what the button does", () => {
    expect(makeLabel("Worked examples")).toBe("Make worked examples");
  });
});

describe("makeRequest", () => {
  it("asks for the material in a sentence", () => {
    expect(makeRequest("Slides")).toBe("Make the slides.");
    expect(makeRequest("Worked examples")).toBe("Make the worked examples.");
  });
});


describe("toMake", () => {
  const types = [info("slide-deck", "Slides"), info("lesson-note", "Lesson note")];

  it("offers the plan, with its other ways, when there is none", () => {
    expect(toMake("none", types, [], "/plan/new")).toEqual([
      { type: "lesson-plan", label: "Lesson plan", ways: "/plan/new" },
    ]);
  });

  it("offers nothing while the plan waits for review", () => {
    expect(toMake("draft", types, [], "/plan/new")).toEqual([]);
  });

  it("offers the materials not made once the plan is approved", () => {
    expect(toMake("approved", types, [made("slide-deck")], "/plan/new").map((t) => t.type)).toEqual([
      "lesson-note",
    ]);
  });
});
