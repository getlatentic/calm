import { expect, it } from "vitest";

import { canClear, clearsText, startOverNoticeOf } from "./startOverNotice";

it("says nothing before the check has answered", () => {
  expect(startOverNoticeOf(undefined)).toEqual({ kind: "none" });
});

it("explains a blocked lesson in the teacher's words, and offers no clearing", () => {
  const notice = startOverNoticeOf({ counts: { artefacts: 2 }, blocked: ["a study ran on this lesson"] });
  expect(notice).toEqual({
    kind: "blocked",
    text: "This is one of the study's own lessons, so it cannot be cleared.",
  });
  expect(canClear(notice)).toBe(false);
});

it("offers clearing only when something was made", () => {
  const made = startOverNoticeOf({ counts: { plan_versions: 1 }, blocked: [] });
  expect(made).toEqual({ kind: "clears", summary: "1 plan" });
  expect(canClear(made)).toBe(true);
  expect(canClear(startOverNoticeOf({ counts: {}, blocked: [] }))).toBe(false);
});

it("words the warning by whether anything was made", () => {
  expect(clearsText("1 plan")).toContain("clears what was made for the lesson: 1 plan. ");
  expect(clearsText("")).toMatch(/^Nothing was made for this lesson yet\. The lesson/);
});
