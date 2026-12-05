import { describe, expect, it } from "vitest";

import type { AuditAssignmentSlot, H2AssignmentSlot } from "../types";

import {
  auditCount,
  bundleSummary,
  isAtCapacity,
  isAuditRoleFull,
  learnerName,
  learnersByStudentId,
  lessonHeading,
  parseAuditRole,
  ratersCount,
} from "./slotView";

const audit = {
  raters: [1, 2],
  capacity: 2,
  adjudicators: [],
  adjudicator_capacity: 1,
} as unknown as AuditAssignmentSlot;

describe("bundleSummary", () => {
  it("counts one case without a plural and omits audit items when none", () => {
    expect(bundleSummary({ h1_assigned: 1, h2_assigned: 1, audit_assigned: 0 })).toBe(
      "Assigned — lesson ✓ · 1 focal case",
    );
  });
  it("pluralises and lists audit items", () => {
    expect(bundleSummary({ h1_assigned: 0, h2_assigned: 3, audit_assigned: 4 })).toBe(
      "Assigned — lesson — · 3 focal cases · 4 audit items",
    );
  });
});

describe("slot facts", () => {
  it("counts raters and capacity", () => {
    expect(ratersCount({ raters: [1], capacity: 3 })).toBe("1 / 3 raters");
    expect(isAtCapacity({ raters: [1, 2, 3], capacity: 3 })).toBe(true);
    expect(isAtCapacity({ raters: [1], capacity: 3 })).toBe(false);
  });
  it("names the lesson and the learner", () => {
    expect(lessonHeading(null)).toBe("H1 · Lesson");
    expect(lessonHeading("Cells")).toBe("H1 · Cells");
    expect(learnerName({ student_full_name: null, student_id: "s1" } as H2AssignmentSlot)).toBe("s1");
  });
  it("sorts learners by id", () => {
    const slots = [{ student_id: "b" }, { student_id: "a" }] as H2AssignmentSlot[];
    expect(learnersByStudentId(slots).map((s) => s.student_id)).toEqual(["a", "b"]);
  });
});

describe("audit slots", () => {
  it("describes both counts", () => {
    expect(auditCount(audit)).toBe("2 / 2 raters · 0 / 1 adjudicator");
  });
  it("checks the capacity of the role being assigned", () => {
    expect(isAuditRoleFull(audit, "rater")).toBe(true);
    expect(isAuditRoleFull(audit, "adjudicator")).toBe(false);
  });
  it("reads a role, defaulting to rater", () => {
    expect(parseAuditRole("adjudicator")).toBe("adjudicator");
    expect(parseAuditRole("x")).toBe("rater");
  });
});
