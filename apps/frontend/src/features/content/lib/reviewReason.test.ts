import { expect, it } from "vitest";

import { rejectionDetail } from "./reviewReason";

it("gives the reason without its closing full stops and spaces", () => {
  expect(rejectionDetail("Too long. ")).toBe("Too long");
  expect(rejectionDetail("Too long...  \n")).toBe("Too long");
  expect(rejectionDetail("Too long. Cut it.")).toBe("Too long. Cut it");
});

it("tells the teacher what to do when no reason was given", () => {
  expect(rejectionDetail(null)).toBe("Ask the agent to revise it, then review it again.");
  expect(rejectionDetail("")).toBe("Ask the agent to revise it, then review it again.");
});

it("copes with a reason of nothing but stops", () => {
  expect(rejectionDetail("...")).toBe("");
});
