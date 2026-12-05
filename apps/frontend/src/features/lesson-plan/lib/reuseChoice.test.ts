import { describe, expect, it } from "vitest";

import type { PlanSource } from "../api/reusePlan";

import { pendingChoiceOf, reuseErrorMessage, reuseIsReady } from "./reuseChoice";

const source = { kind: "file" } as unknown as PlanSource;
const pending = {
  unmapped: [{ lesson_objective_id: "a", objective_text: "A" }],
  choices: [],
};

describe("pendingChoiceOf", () => {
  it("is the result only when choices are needed", () => {
    expect(pendingChoiceOf(undefined)).toBeNull();
    expect(pendingChoiceOf({ status: "reused" })).toBeNull();
    expect(
      pendingChoiceOf({ status: "needs_curriculum_choice", ...pending }),
    ).not.toBeNull();
  });
});

describe("reuseIsReady", () => {
  it("needs a source", () => {
    expect(reuseIsReady(null, null, {})).toBe(false);
  });

  it("is ready with a source and nothing to choose", () => {
    expect(reuseIsReady(source, null, {})).toBe(true);
  });

  it("waits for a choice on every unmapped objective", () => {
    expect(reuseIsReady(source, pending, {})).toBe(false);
    expect(reuseIsReady(source, pending, { a: "c1" })).toBe(true);
  });
});

describe("reuseErrorMessage", () => {
  it("uses an error's message, else a general one", () => {
    expect(reuseErrorMessage(new Error("boom"))).toBe("boom");
    expect(reuseErrorMessage("x")).toBe("Something went wrong.");
  });
});
