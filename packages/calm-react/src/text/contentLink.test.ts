import { expect, it } from "vitest";

import { contentLinkOf, keepContentLinks } from "./contentLink";

it("reads the content and whether the link is to its file, with or without the sandbox prefix", () => {
  expect(contentLinkOf("sandbox:content://AT-7d3d/file")).toEqual({ contentId: "AT-7d3d", file: true });
  expect(contentLinkOf("content://AT-7d3d")).toEqual({ contentId: "AT-7d3d", file: false });
});

it("is not a content link for any other address", () => {
  expect(contentLinkOf("https://example.com/content://AT-1")).toBeNull();
  expect(contentLinkOf("content://")).toBeNull();
});

it("keeps a content link and still strips an unsafe one", () => {
  expect(keepContentLinks("sandbox:content://AT-1/file")).toBe("sandbox:content://AT-1/file");
  const script = ["javascript", "alert(1)"].join(":");
  expect(keepContentLinks(script)).toBe("");
  expect(keepContentLinks("https://example.com/a")).toBe("https://example.com/a");
});
