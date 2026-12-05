import { describe, expect, it } from "vitest";

import type { ContentSummary, ContentTypeInfo } from "./types";

import { lessonContentView, typesToShow } from "./lessonSections";

const idle = { isLoading: false, isError: false };

describe("lessonContentView", () => {
  it("is loading while either list loads, before a failure is read", () => {
    expect(lessonContentView({ isLoading: true, isError: false }, idle)).toEqual({ kind: "loading" });
    expect(lessonContentView({ isLoading: false, isError: true }, { isLoading: true, isError: false })).toEqual({
      kind: "loading",
    });
  });
  it("is failed when either list failed", () => {
    expect(lessonContentView(idle, { isLoading: false, isError: true })).toEqual({ kind: "failed" });
  });
  it("is ready otherwise", () => {
    expect(lessonContentView(idle, idle)).toEqual({ kind: "ready" });
  });
});

describe("typesToShow", () => {
  const info = (type: string, extra: Partial<ContentTypeInfo> = {}) =>
    ({ type, audience: "teacher", retired: false, ...extra }) as ContentTypeInfo;
  const types = [
    info("a"),
    info("b", { audience: "learner" }),
    info("c"),
    info("old", { retired: true }),
    info("older", { retired: true }),
  ];
  const made = [{ type: "old", level: "class" }] as ContentSummary[];

  it("keeps one audience's types, in order", () => {
    expect(typesToShow(types, "learner", [], made).map((t) => t.type)).toEqual(["b"]);
  });
  it("drops left-out types", () => {
    expect(typesToShow(types, "teacher", ["c"], made).map((t) => t.type)).toEqual(["a", "old"]);
  });
  it("keeps a retired type only while something made from it is there", () => {
    expect(typesToShow(types, "teacher", [], made).map((t) => t.type)).toEqual(["a", "c", "old"]);
  });
});
