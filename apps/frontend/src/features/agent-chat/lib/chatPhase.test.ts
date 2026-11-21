import { expect, it } from "vitest";

import { chatPhase } from "./chatPhase";

it("writing first, then the plan, then a failure, else nothing yet", () => {
  expect(chatPhase({ writing: true, hasPlan: true, failed: true })).toBe("writing");
  expect(chatPhase({ writing: false, hasPlan: true, failed: true })).toBe("done");
  expect(chatPhase({ writing: false, hasPlan: false, failed: true })).toBe("failed");
  expect(chatPhase({ writing: false, hasPlan: false, failed: false })).toBe("idle");
});
