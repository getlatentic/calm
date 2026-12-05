import { expect, it } from "vitest";

import type { ContentBlock } from "./lesson-schema";

import { blockKey } from "./blockKey";

const block = (id?: string) => ({ type: "explanation", id, content: "" }) as unknown as ContentBlock;

it("keys a block by its id", () => {
  expect(blockKey(block("b1"), "s1", 2)).toBe("b1");
});

it("keys a block without an id by its owner and place", () => {
  expect(blockKey(block(), "s1", 2)).toBe("s1-2");
});
