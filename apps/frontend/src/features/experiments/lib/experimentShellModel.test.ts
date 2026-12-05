import { describe, expect, it } from "vitest";

import type { ExperimentDetail } from "./experiments";

import { experimentShellModel } from "./experimentShellModel";

const experiment = (over: Record<string, unknown>) => over as unknown as ExperimentDetail;

describe("experimentShellModel", () => {
  it("falls back to a placeholder title and an empty scope while loading", () => {
    const model = experimentShellModel(undefined, "e1", "/research/experiments/e1");
    expect(model).toMatchObject({
      lessonTitle: "Lesson plan unset",
      workspaceLabel: "",
      rehearsed: false,
      base: "/research/experiments/e1",
    });
  });
  it("joins grade and subject, and marks synthetic or mixed runs as rehearsed", () => {
    const model = experimentShellModel(
      experiment({ grade_level: "JSS1", subject_name: "Maths", evaluation_mode: "mixed", lesson_title: "Fractions" }),
      "e1",
      "/research/experiments/e1",
    );
    expect(model).toMatchObject({ workspaceLabel: "JSS1 · Maths", rehearsed: true, lessonTitle: "Fractions" });
  });
  it("activates the overview tab at the base path, where End Study is allowed", () => {
    const model = experimentShellModel(undefined, "e1", "/research/experiments/e1");
    expect(model.tabs.filter((tab) => tab.active).map((tab) => tab.label)).toEqual(["Overview"]);
    expect(model.showEndStudyControl).toBe(true);
    expect(model.trailingLabel).toBeUndefined();
  });
  it("names the tab in the breadcrumb and hides End Study on Live", () => {
    const model = experimentShellModel(undefined, "e1", "/research/experiments/e1/live");
    expect(model.trailingLabel).toBe("Live");
    expect(model.showEndStudyControl).toBe(false);
  });
  it("offers the run link while the experiment is open and the code falls back to the id", () => {
    const model = experimentShellModel(undefined, "e1", "/research/experiments/e1");
    expect(model).toMatchObject({
      showRunLink: true,
      runHref: "/research/experiments/e1/run",
      runLabel: "Run test →",
      experimentCode: "e1",
      isSandbox: false,
    });
  });
});
