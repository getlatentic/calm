import { describe, expect, it } from "vitest";

import { errorMessageOr } from "./errorMessage";

describe("errorMessageOr", () => {
  it("reads an Error's message", () => {
    expect(errorMessageOr(new Error("boom"), "fallback")).toBe("boom");
  });
  it("falls back for anything else", () => {
    expect(errorMessageOr("boom", "fallback")).toBe("fallback");
    expect(errorMessageOr(undefined, "fallback")).toBe("fallback");
  });
});
