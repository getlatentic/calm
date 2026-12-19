import { expect, it } from "vitest";

import { minorSummary } from "./minorSummary";

it("takes the first line that has words, without markdown marks", () => {
  expect(minorSummary("\n**I've updated the lesson note:**\n\n- Fixed the intro")).toBe(
    "I've updated the lesson note:",
  );
});

it("is empty for empty text", () => {
  expect(minorSummary("  \n ")).toBe("");
});
