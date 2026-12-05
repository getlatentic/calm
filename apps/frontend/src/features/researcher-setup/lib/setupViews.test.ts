import { describe, expect, it } from "vitest";

import type { ResearchLearner, SchoolClass, SchoolSetupCatalog, SchoolSetupWorkspace } from "../types";

import {
  classOptions,
  learnerLine,
  selectedClassIdOf,
  setupSteps,
  workspaceChoices,
  workspaceLines,
} from "./setupViews";

describe("setupSteps", () => {
  it("makes the class step current until a workspace exists", () => {
    const steps = setupSteps({ schoolId: "s", workspaceCount: 0, isResearchManager: false });
    expect(steps.map((step) => step.state)).toEqual(["done", "current", "todo"]);
    expect(steps.map((step) => step.marker)).toEqual(["✓", 2, 3]);
    expect(steps.map((step) => step.hasArrow)).toEqual([true, true, false]);
  });
  it("moves on to learners once a workspace exists", () => {
    const steps = setupSteps({ schoolId: "s", workspaceCount: 2, isResearchManager: false });
    expect(steps.map((step) => step.state)).toEqual(["done", "done", "current"]);
  });
  it("adds the experiment step for a research manager", () => {
    const steps = setupSteps({ schoolId: "s", workspaceCount: 1, isResearchManager: true });
    expect(steps).toHaveLength(4);
    expect(steps[3]).toMatchObject({ href: "/research/experiments/new?schoolId=s", hasArrow: false });
    expect(steps[2]?.hasArrow).toBe(true);
  });
});

describe("class and learner facts", () => {
  const classes = [
    { id: "a", name: "JSS1", grade: "7" },
    { id: "b", name: "JSS2" },
  ] as SchoolClass[];
  it("picks the chosen class, else the first, else none", () => {
    expect(selectedClassIdOf("b", classes)).toBe("b");
    expect(selectedClassIdOf("", classes)).toBe("a");
    expect(selectedClassIdOf("", [])).toBe("");
  });
  it("labels a class with its grade when it has one", () => {
    expect(classOptions(classes)).toEqual([
      { value: "a", label: "JSS1 · 7" },
      { value: "b", label: "JSS2 " },
    ]);
  });
  it("describes a learner by code, else id", () => {
    expect(learnerLine({ student_id: "s1", code: null, track: "General" } as ResearchLearner)).toBe("s1 · General");
    expect(learnerLine({ student_id: "s1", code: "c1", track: "General" } as ResearchLearner)).toBe("c1 · General");
  });
});

describe("workspaces", () => {
  it("describes a workspace and defaults the teacher name", () => {
    const workspace = {
      class_name: "A",
      subject_name: "Math",
      term: "T1",
      academic_year: "2026",
    } as SchoolSetupWorkspace;
    expect(workspaceLines(workspace)).toEqual(["A · Math · T1 · 2026", "Teacher"]);
  });
  it("offers no choices before the catalog loads", () => {
    expect(workspaceChoices(undefined)).toEqual({ grades: [], subjects: [], teachers: [], years: [], terms: [] });
  });
  it("labels a teacher by name, else email", () => {
    const catalog = {
      grade_levels: [],
      subjects: [],
      teachers: [{ id: "t", full_name: null, email: "t@x" }],
      academic_years: ["2026"],
      suggested_terms: ["T1"],
    } as unknown as SchoolSetupCatalog;
    const choices = workspaceChoices(catalog);
    expect(choices.teachers).toEqual([{ value: "t", label: "t@x" }]);
    expect(choices.years).toEqual([{ value: "2026", label: "2026" }]);
  });
});
