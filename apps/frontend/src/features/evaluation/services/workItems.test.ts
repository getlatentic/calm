import { expect, it } from "vitest";

import { WORK_KIND_LABEL, workItemHref, workKindOf } from "./workItems";

it("opens each kind of work at its own page and names it without a hypothesis", () => {
  expect(workItemHref({ kind: "revision_note", item_id: "P-1", label: "", done: false })).toBe(
    "/research/rater/h1/P-1",
  );
  expect(workItemHref({ kind: "source_check", item_id: "AU-1", label: "", done: true })).toBe(
    "/research/rater/audit/AU-1",
  );
  expect(workKindOf("H2")).toBe("learner_comparison");
  expect(Object.values(WORK_KIND_LABEL).join(" ")).not.toMatch(/H1|H2|C\d|P\d/);
});
