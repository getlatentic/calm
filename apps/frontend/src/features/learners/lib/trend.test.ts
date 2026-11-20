import { expect, it } from "vitest";

import { trendOf } from "./trend";

const score = (correct: number | null, out_of: number | null = 10) => ({ band: "reinforce" as const, correct, out_of });

it("reads the latest score against the first of the recent ones", () => {
  expect(trendOf([score(8), score(6), score(3)])).toBe("down");
  expect(trendOf([score(4), score(6)])).toBe("up");
  expect(trendOf([score(6), score(2), score(6)])).toBe("level");
  // 33% to 25% is down, whatever came between.
  expect(trendOf([score(4, 12), score(2, 10), score(2.5, 10)])).toBe("down");
});

it("needs two counted scores to say", () => {
  expect(trendOf([score(6)])).toBeNull();
  expect(trendOf([score(null, null), score(6)])).toBeNull();
});
