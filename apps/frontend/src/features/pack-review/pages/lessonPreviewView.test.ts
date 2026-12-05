import { describe, expect, it } from "vitest";

import type { PackArtefact } from "../types";

import { resolveLessonPreviewView } from "./lessonPreviewView";

const pack = { artefact_id: "a1" } as PackArtefact;

describe("resolveLessonPreviewView", () => {
  it("loads first, then reports a missing or failed pack, then the pack", () => {
    expect(resolveLessonPreviewView({ pack: undefined, isLoading: true, isError: false })).toEqual({ kind: "loading" });
    expect(resolveLessonPreviewView({ pack: undefined, isLoading: false, isError: false })).toEqual({
      kind: "notFound",
    });
    expect(resolveLessonPreviewView({ pack, isLoading: false, isError: true })).toEqual({ kind: "notFound" });
    expect(resolveLessonPreviewView({ pack, isLoading: false, isError: false })).toEqual({ kind: "ready", pack });
  });
});
