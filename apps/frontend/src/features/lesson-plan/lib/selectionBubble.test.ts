import { expect, it } from "vitest";

import { askedRequestOf, bubblePositionOf } from "./selectionBubble";

it("places the bubble just under the start of the selected text", () => {
  expect(bubblePositionOf({ left: 40, bottom: 100 })).toEqual({ position: "fixed", left: 40, top: 108 });
});

it("trims the request, and has none while it is blank", () => {
  expect(askedRequestOf("  add a word problem ")).toBe("add a word problem");
  expect(askedRequestOf("  \n ")).toBeNull();
  expect(askedRequestOf("")).toBeNull();
});
