import type { AuditAssignmentSlot, H2AssignmentSlot } from "../types";

export type AuditRole = "adjudicator" | "rater";

/** What assigning a rater to the whole experiment did, in one line. */
export type BundleResult = { audit_assigned: number; h1_assigned: number; h2_assigned: number; };

export function bundleSummary(result: BundleResult): string {
  const lesson = result.h1_assigned ? "✓" : "—";
  const plural = result.h2_assigned === 1 ? "" : "s";
  const audit = result.audit_assigned ? ` · ${result.audit_assigned} audit items` : "";
  return `Assigned — lesson ${lesson} · ${result.h2_assigned} focal case${plural}${audit}`;
}

export const ratersCount = (slot: { capacity: number; raters: unknown[]; }) =>
  `${slot.raters.length} / ${slot.capacity} raters`;

export const isAtCapacity = (slot: { capacity: number; raters: unknown[]; }) => slot.raters.length >= slot.capacity;

/** The learner's name when the study knows it, otherwise their id. */
export const learnerName = (slot: H2AssignmentSlot) => slot.student_full_name ?? slot.student_id;

export const lessonHeading = (lessonTitle: null | string) => `H1 · ${lessonTitle ?? "Lesson"}`;

export const auditCount = (slot: AuditAssignmentSlot) =>
  `${slot.raters.length} / ${slot.capacity} raters · ${slot.adjudicators.length} / ${slot.adjudicator_capacity} adjudicator`;

/** Whether the role being assigned already has all its places taken on an audit item. */
export function isAuditRoleFull(slot: AuditAssignmentSlot, role: AuditRole): boolean {
  return role === "adjudicator"
    ? slot.adjudicators.length >= slot.adjudicator_capacity
    : slot.raters.length >= slot.capacity;
}

export const parseAuditRole = (value: string): AuditRole => (value === "adjudicator" ? "adjudicator" : "rater");

/** Learners in student-id order. */
export const learnersByStudentId = (slots: H2AssignmentSlot[]) =>
  [...slots].sort((a, b) => a.student_id.localeCompare(b.student_id));
