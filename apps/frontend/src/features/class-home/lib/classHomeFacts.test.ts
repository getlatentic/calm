import { describe, expect, it } from "vitest";

import type { WeekRow } from "@/features/class-landing/lib/weeks";

import { approvedLessonsOf, approvedVersionsOf, draftedLessonsOf, workspaceFacts } from "./classHomeFacts";

describe("approvedVersionsOf", () => {
  it("keeps only lessons with an approved version", () => {
    const versions = approvedVersionsOf([
      { lesson_period_id: "L1", latest_approved_version_id: "V1" },
      { lesson_period_id: "L2", latest_approved_version_id: null },
      { lesson_period_id: "L3" },
    ]);
    expect([...versions]).toEqual([["L1", "V1"]]);
  });
});

describe("draftedLessonsOf", () => {
  it("names the lessons with plans waiting", () => {
    const drafted = draftedLessonsOf([
      { lesson_period_id: "L1", plans_to_approve: 2 },
      { lesson_period_id: "L2", plans_to_approve: 0 },
    ]);
    expect([...drafted]).toEqual(["L1"]);
  });
});

describe("approvedLessonsOf", () => {
  const week: WeekRow = {
    id: "W",
    number: 1,
    title: "Fractions",
    startsOn: null,
    current: true,
    waiting: 0,
    lessons: [
      { id: "L1", title: "a", waiting: null },
      { id: "L2", title: "b", waiting: null },
    ],
  };
  it("pairs the week's approved lessons with their versions", () => {
    expect(approvedLessonsOf(week, new Map([["L2", "V2"]]))).toEqual([{ id: "L2", versionId: "V2" }]);
  });
  it("is empty without a teaching week", () => {
    expect(approvedLessonsOf(null, new Map([["L2", "V2"]]))).toEqual([]);
  });
});

describe("workspaceFacts", () => {
  it("names the class and where its settings are", () => {
    expect(workspaceFacts({ class_name: "JSS 1A", subject_name: "Maths", term: "First", school_id: "S" })).toEqual({
      classLabel: "JSS 1A Maths",
      term: "First",
      settingsHref: "/app/settings/workspaces/S/classes",
    });
  });
  it("is blank before a class is open", () => {
    expect(workspaceFacts(null)).toEqual({ classLabel: "", term: null, settingsHref: null });
  });
});
