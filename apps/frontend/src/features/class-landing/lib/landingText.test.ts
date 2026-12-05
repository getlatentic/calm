import { expect, it } from "vitest";

import type { TeachingWorkspace } from "@/features/teaching-workspace/types";

import { landingHeading, landingSubtitle } from "./landingText";

const workspace = (parts: Partial<TeachingWorkspace>) => parts as TeachingWorkspace;

it("heads the page with the class and subject", () => {
  expect(landingHeading(workspace({ class_name: "JSS1", subject_name: "Maths" }))).toBe("JSS1 · Maths");
  expect(landingHeading(workspace({ subject_name: "Maths" }))).toBe("Maths");
});

it("says which week of the term it is, else the term and its weeks", () => {
  expect(landingSubtitle(workspace({ term: "First Term" }), 3, 12)).toBe("Week 3 of 12");
  expect(landingSubtitle(workspace({ term: "First Term" }), undefined, 12)).toBe("First Term · 12 weeks");
  expect(landingSubtitle(workspace({ term: "First Term" }), null, 0)).toBe("First Term");
  expect(landingSubtitle(workspace({}), undefined, 0)).toBe("");
});
