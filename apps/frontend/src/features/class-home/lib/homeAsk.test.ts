import { expect, it } from "vitest";

import { draftingAt, HOME_DRAFT } from "./homeAsk";

it("puts the words in the address, and leaves the bare page when nothing was typed", () => {
  expect(new URL(draftingAt("/app/chat", "slides & notes"), "https://calm.example").searchParams.get(HOME_DRAFT)).toBe(
    "slides & notes",
  );
  expect(draftingAt("/app/chat", "  ")).toBe("/app/chat");
});
