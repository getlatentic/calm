import { expect, it } from "vitest";

import type { HomeRow } from "./lessonHome";

import {
  homeRowDrawingOf,
  makingDetailOf,
  makingProgressOf,
  makingStatusOf,
} from "./homeRowView";

const base: HomeRow = { key: "k", title: "T", status: "notStarted" };
const action = { label: "Go", href: "/go" };

it("draws a make button only when a plan version exists to make it from", () => {
  const row = { ...base, create: { type: "slide-deck" }, action };
  expect(homeRowDrawingOf(row, "PV-1").kind).toBe("create");
  expect(homeRowDrawingOf(row, null).kind).toBe("action");
});

it("prefers a button to a chevron, and a chevron to a plain line", () => {
  expect(homeRowDrawingOf({ ...base, action, href: "/h" }, null).kind).toBe("action");
  expect(homeRowDrawingOf({ ...base, href: "/h" }, null).kind).toBe("link");
  expect(homeRowDrawingOf(base, null).kind).toBe("plain");
});

it("says what making stands at, and keeps the row's own status when idle", () => {
  expect(makingProgressOf(true, true)).toBe("writing");
  expect(makingProgressOf(false, true)).toBe("stopped");
  expect(makingProgressOf(false, false)).toBe("idle");
  expect(makingStatusOf("writing", "notStarted")).toBe("inProgress");
  expect(makingStatusOf("stopped", "notStarted")).toBe("rejected");
  expect(makingStatusOf("idle", "notStarted")).toBe("notStarted");
  expect(makingDetailOf("idle")).toBeUndefined();
  expect(makingDetailOf("stopped")).toBe("Could not finish. Nothing was saved.");
});
