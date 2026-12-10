import { describe, expect, it } from "vitest";

import { type OpeningFacts, openingStage, openingStatus } from "./openingStatus";

const facts = (over: Partial<OpeningFacts>): OpeningFacts => ({
  asking: false,
  opened: false,
  problem: null,
  slow: false,
  ...over,
});

describe("openingStage", () => {
  it("is checking, then slow, then opening once the class exists", () => {
    expect(openingStage(facts({}))).toEqual({ kind: "checking" });
    expect(openingStage(facts({ slow: true }))).toEqual({ kind: "slow" });
    expect(openingStage(facts({ opened: true, slow: true }))).toEqual({ kind: "opening" });
  });

  it("puts a stop first, then a click Cloudflare wants", () => {
    expect(openingStage(facts({ asking: true }))).toEqual({ kind: "click" });
    expect(openingStage(facts({ asking: true, problem: "No." }))).toEqual({ kind: "stuck", problem: "No." });
  });
});

it("says what is happening, or what the visitor must do, and nothing after a stop", () => {
  expect(openingStatus({ kind: "checking" })).toBe("Getting your free day ready…");
  expect(openingStatus({ kind: "slow" })).toBe("Still getting it ready…");
  expect(openingStatus({ kind: "click" })).toBe("Tick the box to show you're a person.");
  expect(openingStatus({ kind: "opening" })).toBe("Opening your class…");
  expect(openingStatus({ kind: "stuck", problem: "No." })).toBeNull();
});
