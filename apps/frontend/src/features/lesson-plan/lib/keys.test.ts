import { describe, expect, it } from "vitest";

import { isEnter, isPlainEnter } from "./keys";

describe("isPlainEnter", () => {
  it("is Enter without Shift only", () => {
    expect(isPlainEnter({ key: "Enter", shiftKey: false })).toBe(true);
    expect(isPlainEnter({ key: "Enter", shiftKey: true })).toBe(false);
    expect(isPlainEnter({ key: "a" })).toBe(false);
  });
});

describe("isEnter", () => {
  it("ignores Shift", () => {
    expect(isEnter({ key: "Enter", shiftKey: true })).toBe(true);
    expect(isEnter({ key: "Tab" })).toBe(false);
  });
});
