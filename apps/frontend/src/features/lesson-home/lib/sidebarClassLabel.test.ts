import { describe, expect, it } from "vitest";

import type { TeachingWorkspace } from "@/features/teaching-workspace/types";

import { sidebarClassLabel } from "./sidebarClassLabel";

const workspace = (over: Partial<TeachingWorkspace>) =>
  ({ name: "My workspace", class_name: null, subject_name: null, term: null, ...over }) as unknown as TeachingWorkspace;

describe("sidebarClassLabel", () => {
  it("joins the class and the subject", () => {
    expect(sidebarClassLabel(workspace({ class_name: "JSS1 Gold", subject_name: "Maths" }))).toBe("JSS1 Gold · Maths");
    expect(sidebarClassLabel(workspace({ class_name: "JSS1 Gold" }))).toBe("JSS1 Gold");
  });

  it("falls back to the class label when neither is set", () => {
    expect(sidebarClassLabel(workspace({ term: "Term 1" }))).toBe("Term 1");
    expect(sidebarClassLabel(workspace({}))).toBe("My workspace");
  });

  it("says Lessons with no class open", () => {
    expect(sidebarClassLabel(undefined)).toBe("Lessons");
    expect(sidebarClassLabel(null)).toBe("Lessons");
  });
});
