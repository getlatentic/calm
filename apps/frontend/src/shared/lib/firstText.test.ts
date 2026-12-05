import { expect, it } from "vitest";

import { firstText } from "./firstText";

it("skips null, undefined and empty text", () => {
  expect(firstText(null, undefined, "", "a", "b")).toBe("a");
});

it("is undefined when no candidate has text", () => {
  expect(firstText(null, "")).toBeUndefined();
});
