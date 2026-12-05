import { describe, expect, it } from "vitest";

import type { RatedSet, RaterSchedule } from "@/features/study-ratings/types";

import type { ExperimentAssignments, H2AssignmentSlot } from "../types";

import {
  listJoiner,
  resolveAssignmentsPageView,
  resolveClassNoteView,
  resolveLearnerRaterView,
  resolveRaterPickerMode,
} from "./assignmentViews";

const set = (part: number) => ({ part }) as RatedSet;
const slot = {} as H2AssignmentSlot;
const assignments = (h2: H2AssignmentSlot[]) => ({ h1: null, h2, audit: [] }) as unknown as ExperimentAssignments;
const schedule = (parts: number[]) => ({ sets: parts.map(set), compared_lessons: [] }) as unknown as RaterSchedule;

describe("resolveLearnerRaterView", () => {
  it("prefers the study's Part 2 sets", () => {
    expect(resolveLearnerRaterView(schedule([1, 2]), assignments([slot])).kind).toBe("compared");
  });

  it("says Part 2 left the lesson out when only Part 1 was rated", () => {
    expect(resolveLearnerRaterView(schedule([1]), assignments([slot])).kind).toBe("leftOut");
  });

  it("falls back to the app's assignments, then to none", () => {
    expect(resolveLearnerRaterView(undefined, assignments([slot])).kind).toBe("assigned");
    expect(resolveLearnerRaterView(undefined, assignments([])).kind).toBe("none");
  });
});

describe("resolveAssignmentsPageView", () => {
  const view = assignments([]);
  it("orders loading, failed, ended and open", () => {
    expect(
      resolveAssignmentsPageView({ isLoading: true, isError: true, assignments: view, lifecycleEnded: true }).kind,
    ).toBe("loading");
    expect(
      resolveAssignmentsPageView({ isLoading: false, isError: false, assignments: undefined, lifecycleEnded: false })
        .kind,
    ).toBe("failed");
    expect(
      resolveAssignmentsPageView({ isLoading: false, isError: true, assignments: view, lifecycleEnded: false }).kind,
    ).toBe("failed");
    expect(
      resolveAssignmentsPageView({ isLoading: false, isError: false, assignments: view, lifecycleEnded: true }).kind,
    ).toBe("ended");
    expect(
      resolveAssignmentsPageView({ isLoading: false, isError: false, assignments: view, lifecycleEnded: false }).kind,
    ).toBe("open");
  });
});

describe("resolveRaterPickerMode", () => {
  it("checks capacity before the options", () => {
    expect(resolveRaterPickerMode(true, 0)).toBe("atCapacity");
    expect(resolveRaterPickerMode(false, 0)).toBe("everyoneAssigned");
    expect(resolveRaterPickerMode(false, 2)).toBe("ready");
  });
});

describe("listJoiner", () => {
  it("joins with commas and a final and", () => {
    expect([0, 1, 2].map((i) => listJoiner(i, 3))).toEqual(["", ", ", " and "]);
    expect([0, 1].map((i) => listJoiner(i, 2))).toEqual(["", " and "]);
  });
});

describe("resolveClassNoteView", () => {
  it("shows the study schedule when Part 1 sets exist", () => {
    expect(resolveClassNoteView([set(1)], assignments([]))).toEqual({ kind: "schedule", sets: [set(1)] });
  });
  it("falls back to the raters assigned to the lesson", () => {
    const withH1 = { h1: { raters: [{ rater_id: "r" }] }, h2: [], audit: [] } as unknown as ExperimentAssignments;
    expect(resolveClassNoteView([], withH1)).toEqual({ kind: "assigned", raters: [{ rater_id: "r" }] });
    expect(resolveClassNoteView([], assignments([]))).toEqual({ kind: "assigned", raters: [] });
  });
});
