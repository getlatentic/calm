import { describe, expect, it } from "vitest";

import { dotState } from "./progressDots";

describe("dotState", () => {
  it("marks the section being read, those before it and those after it", () => {
    expect([0, 1, 2].map((dot) => dotState(dot, 1))).toEqual(["done", "current", "ahead"]);
  });
});
