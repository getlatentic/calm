import { expect, it } from "vitest";

import type { TeachingWorkspace } from "@/features/teaching-workspace/types";

import { resolveClassTerm, termChosen } from "./classTermModel";

const workspace = (id: string, classId: string, subject: string) =>
  ({ id, class_id: classId, subject_code: subject }) as TeachingWorkspace;

const term1 = workspace("a", "c1", "MTH");
const term2 = workspace("b", "c1", "MTH");
const otherSubject = workspace("c", "c1", "ENG");
const otherClass = workspace("d", "c2", "MTH");

it("is hidden when no workspace is open or it is another class's", () => {
  expect(resolveClassTerm("c1", [term1, term2], null)).toEqual({ kind: "hidden" });
  expect(resolveClassTerm("c1", [otherClass], otherClass)).toEqual({ kind: "hidden" });
});

it("is hidden when the open class has only one term for its subject", () => {
  expect(resolveClassTerm("c1", [term1, otherSubject, otherClass], term1)).toEqual({ kind: "hidden" });
});

it("offers the terms of the open class's subject, with the current one", () => {
  expect(resolveClassTerm("c1", [term1, term2, otherSubject, otherClass], term2)).toEqual({
    kind: "choose",
    current: term2,
    terms: [term1, term2],
  });
});

it("names the chosen term, or none when the selection matches no term", () => {
  expect(termChosen([term1, term2], ["b"])).toBe(term2);
  expect(termChosen([term1, term2], [])).toBeUndefined();
  expect(termChosen([term1, term2], ["zzz"])).toBeUndefined();
});
