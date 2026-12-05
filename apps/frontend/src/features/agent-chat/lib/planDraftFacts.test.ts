import { describe, expect, it } from "vitest";

import type { PlanVersionSummary } from "@/features/lesson-plan/hooks/useSessionPlans";
import type { JobStatus } from "@/shared/api/jobs";

import { draftFailure, liveVersionOf, outlineProgress } from "./planDraftFacts";

const job = (state: JobStatus["state"], error: null | string): JobStatus => ({
  job_id: "J",
  kind: "k",
  subject: null,
  state,
  attempts: 1,
  error,
  result: null,
  created_at: null,
  finished_at: null,
});

describe("draftFailure", () => {
  it("prefers the request's own error", () => {
    expect(draftFailure("request failed", job("failed", "job failed"))).toBe("request failed");
  });
  it("falls back to the error of a failed job", () => {
    expect(draftFailure(null, job("failed", "job failed"))).toBe("job failed");
  });
  it("is empty while nothing failed", () => {
    expect(draftFailure(null, job("running", null))).toBeNull();
    expect(draftFailure(undefined, null)).toBeNull();
  });
});

describe("outlineProgress", () => {
  it("reads written over total", () => {
    expect(outlineProgress({ written: 2, total: 5 })).toEqual({ done: 2, total: 5 });
  });
  it("is empty without an outline", () => {
    expect(outlineProgress(null)).toBeNull();
  });
});

describe("liveVersionOf", () => {
  const version = (status: string): PlanVersionSummary => ({
    plan_id: status,
    version_id: "V",
    session_id: "S",
    subject: "Maths",
    grade: "JSS1",
    status,
    created_at: "2026-01-01",
  });
  it("finds the first draft or approved version", () => {
    expect(liveVersionOf([version("withdrawn"), version("approved"), version("draft")])?.plan_id).toBe("approved");
  });
  it("is empty when no version is live or none is known", () => {
    expect(liveVersionOf([version("rejected")])).toBeNull();
    expect(liveVersionOf(undefined)).toBeNull();
  });
});
