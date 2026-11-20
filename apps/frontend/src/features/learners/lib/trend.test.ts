import { expect, it } from "vitest";

import { scoreText, trendOf } from "./trend";

const score = (correct: number | null, out_of: number | null = 10) => ({ band: "reinforce" as const, correct, out_of });

it("reads the latest score against the one before", () => {
  expect(trendOf([score(8), score(6), score(3)])).toBe("down");
  expect(trendOf([score(4), score(6)])).toBe("up");
  expect(trendOf([score(6), score(6)])).toBe("level");
});

it("needs two counted scores to say", () => {
  expect(trendOf([score(6)])).toBeNull();
  expect(trendOf([score(null, null), score(6)])).toBeNull();
});

it("writes a score short", () => {
  expect(scoreText(score(3))).toBe("3/10");
  expect(scoreText(score(null, null))).toBe("Taken");
});
