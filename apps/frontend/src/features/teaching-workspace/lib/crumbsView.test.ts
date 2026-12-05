import { describe, expect, it } from "vitest";

import { resolveCrumbs } from "./crumbsView";

const workspace = { class_name: "JSS1", subject_name: "Maths", term: "Term 1" };

describe("resolveCrumbs", () => {
  it("names the class and the lesson inside a lesson", () => {
    expect(resolveCrumbs(workspace, { title: "Fractions" })).toEqual({
      kind: "lesson",
      classAndSubject: "JSS1 · Maths",
      lessonTitle: "Fractions",
    });
  });

  it("names the class and term outside a lesson, skipping what is missing", () => {
    expect(resolveCrumbs(workspace, null)).toEqual({ kind: "term", label: "JSS1 · Maths · Term 1" });
    expect(resolveCrumbs({ class_name: "JSS1" }, null)).toEqual({ kind: "term", label: "JSS1" });
  });
});
