import { expect, it } from "vitest";

import {
  approvedNotice,
  closedNotice,
  dayOf,
  planMenuActions,
  standingOf,
} from "./planStanding";

it("reads approved, rejected and withdrawn as they are, and every other status as still open", () => {
  expect(standingOf("approved")).toBe("approved");
  expect(standingOf("rejected")).toBe("rejected");
  expect(standingOf("withdrawn")).toBe("withdrawn");
  expect(standingOf("draft")).toBe("open");
  expect(standingOf(undefined)).toBe("open");
});

it("gives the day of a time after a space, and nothing when there is no time", () => {
  expect(dayOf("2026-11-04T10:00:00Z")).toBe(" 2026-11-04");
  expect(dayOf(null)).toBe("");
  expect(dayOf()).toBe("");
});

it("says when a plan was approved, and unlocks the class materials", () => {
  expect(approvedNotice("2026-11-04T10:00:00Z")).toBe(
    "Approved 2026-11-04. The class materials are unlocked.",
  );
  expect(approvedNotice(null)).toBe(
    "Approved. The class materials are unlocked.",
  );
});

it("says a rejected plan makes nothing, and a withdrawn one leaves what was made", () => {
  expect(closedNotice("rejected", "2026-11-05T10:00:00Z")).toBe(
    "Rejected 2026-11-05. Nothing can be made from this version.",
  );
  expect(closedNotice("withdrawn", "2026-11-05T10:00:00Z")).toBe(
    "Approval withdrawn 2026-11-05. Nothing new can be made from this version. Materials already made from it stay as they are.",
  );
});

it("offers to withdraw only an approval, and a new plan only while the plan is not closed and has a lesson", () => {
  expect(planMenuActions("approved", true)).toEqual(["withdraw", "rewrite"]);
  expect(planMenuActions("open", true)).toEqual(["rewrite"]);
  expect(planMenuActions("open", false)).toEqual([]);
  expect(planMenuActions("rejected", true)).toEqual([]);
  expect(planMenuActions("withdrawn", true)).toEqual([]);
});
