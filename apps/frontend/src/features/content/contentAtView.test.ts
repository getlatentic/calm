import { describe, expect, it } from "vitest";

import type { ContentItem } from "./types";

import { contentAtView } from "./contentAtView";

const item = { id: "c" } as ContentItem;

describe("contentAtView", () => {
  it("is loading while it loads, even when an item is there", () => {
    expect(contentAtView(null, true)).toEqual({ kind: "loading" });
    expect(contentAtView(item, true)).toEqual({ kind: "loading" });
  });
  it("is unreadable when loading ended with no item", () => {
    expect(contentAtView(null, false)).toEqual({ kind: "unreadable" });
  });
  it("is ready with the item", () => {
    expect(contentAtView(item, false)).toEqual({ kind: "ready", item });
  });
});
