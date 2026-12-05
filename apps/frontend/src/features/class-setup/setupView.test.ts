import { expect, it } from "vitest";

import type { WorkspaceClass } from "@/features/workspaces/api";

import type { Curriculum } from "./api";

import { resolveSetupView } from "./setupView";

const CURRICULA = [{ course_id: "M" }] as Curriculum[];
const READY = {
  failed: false,
  workspacesLoaded: true,
  curricula: CURRICULA,
  ownedId: "W-1",
  teaching: { classes: [] as WorkspaceClass[] },
};

it("reports a failed load before anything else", () => {
  expect(resolveSetupView({ ...READY, failed: true, workspacesLoaded: false })).toEqual({ kind: "failed" });
});

it("waits for the workspaces and the curricula", () => {
  expect(resolveSetupView({ ...READY, workspacesLoaded: false })).toEqual({ kind: "loading" });
  expect(resolveSetupView({ ...READY, curricula: undefined })).toEqual({ kind: "loading" });
});

it("waits for an owner's teaching, and asks a non-owner to ask the owner", () => {
  expect(resolveSetupView({ ...READY, teaching: undefined })).toEqual({ kind: "loading" });
  expect(resolveSetupView({ ...READY, ownedId: null, teaching: undefined })).toEqual({ kind: "needsOwner" });
});

it("says when no curriculum is ready", () => {
  expect(resolveSetupView({ ...READY, curricula: [] })).toEqual({ kind: "noCurriculum" });
});

it("shows the form with the owner's classes", () => {
  expect(resolveSetupView(READY)).toEqual({ kind: "form", workspaceId: "W-1", curricula: CURRICULA, classes: [] });
});
