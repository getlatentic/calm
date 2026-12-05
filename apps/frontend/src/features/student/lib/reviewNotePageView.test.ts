import { expect, it } from "vitest";

import type { ReviewNoteManifest } from "@/features/student/api/reviewNote";

import { resolveReviewNotePage } from "./reviewNotePageView";

const manifest = { artefact_id: "a1" } as ReviewNoteManifest;
const load = (over: Partial<Parameters<typeof resolveReviewNotePage>[0]>) => ({
  artefactId: "a1" as null | string,
  isLoading: false,
  isError: false,
  manifest: undefined as ReviewNoteManifest | undefined,
  ...over,
});

it("asks for a note when none is named, before anything else", () => {
  expect(resolveReviewNotePage(load({ artefactId: null, isLoading: true, manifest }))).toEqual({
    kind: "noNoteChosen",
  });
  expect(resolveReviewNotePage(load({ artefactId: "" }))).toEqual({ kind: "noNoteChosen" });
});

it("waits while loading, even when a note is held", () => {
  expect(resolveReviewNotePage(load({ isLoading: true, manifest }))).toEqual({ kind: "loading" });
});

it("fails on an error or when no note came", () => {
  expect(resolveReviewNotePage(load({ isError: true, manifest }))).toEqual({ kind: "failed" });
  expect(resolveReviewNotePage(load({}))).toEqual({ kind: "failed" });
});

it("carries the note and the id it was asked for", () => {
  expect(resolveReviewNotePage(load({ manifest }))).toEqual({ kind: "ready", artefactId: "a1", manifest });
});
