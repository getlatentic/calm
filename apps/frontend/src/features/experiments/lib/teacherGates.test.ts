import { describe, expect, it } from "vitest";

import type { ExperimentSummary } from "./experiments";

import {
  basePackBuilding,
  resolveAssessmentGate,
  resolveBasePackGate,
  resolveLessonNoteGate,
  resolvePlanGate,
} from "./teacherGates";

function experiment(over: {
  executions?: number;
  planned?: boolean;
  readiness?: Partial<ExperimentSummary["readiness"]>;
  status?: null | string;
}): ExperimentSummary {
  const planned = over.planned ?? true;
  return {
    plan_version_id: planned ? "plan-1" : null,
    baseline_approved_by: planned ? "teacher" : null,
    readiness: { lesson_note_approved: true, base_pack_ready: false, ...over.readiness },
    h1_summary: {
      execution_count: over.executions ?? 0,
      latest_execution_status: over.status ?? null,
    },
  } as unknown as ExperimentSummary;
}

describe("resolveAssessmentGate", () => {
  it("is hidden before the plan is accepted and after the send", () => {
    expect(resolveAssessmentGate(experiment({ planned: false }), { ready: false, sent: false }).kind).toBe("hidden");
    expect(resolveAssessmentGate(experiment({}), { ready: true, sent: true }).kind).toBe("hidden");
  });
  it("creates, then sends", () => {
    expect(resolveAssessmentGate(experiment({}), { ready: false, sent: false }).kind).toBe("create");
    expect(resolveAssessmentGate(experiment({}), { ready: true, sent: false }).kind).toBe("send");
  });
});

describe("resolveLessonNoteGate", () => {
  it("creates, then reviews the note, and hides once accepted", () => {
    expect(resolveLessonNoteGate(experiment({ readiness: { lesson_note_approved: false } })).kind).toBe("create");
    expect(
      resolveLessonNoteGate(experiment({ readiness: { lesson_note_approved: false, lesson_note_artefact_id: "n1" } })),
    ).toEqual({ kind: "review", noteId: "n1" });
    expect(resolveLessonNoteGate(experiment({})).kind).toBe("hidden");
  });
});

describe("resolveBasePackGate", () => {
  it("is hidden until the lesson note is accepted and once the pack is", () => {
    expect(resolveBasePackGate(experiment({ readiness: { lesson_note_approved: false } })).kind).toBe("hidden");
    expect(resolveBasePackGate(experiment({ readiness: { base_pack_approved: true } })).kind).toBe("hidden");
  });
  it("offers create when nothing started and again when the last attempt failed", () => {
    expect(resolveBasePackGate(experiment({}))).toEqual({ kind: "create", failed: false });
    expect(resolveBasePackGate(experiment({ executions: 1, status: "failed" }))).toEqual({
      kind: "create",
      failed: true,
    });
  });
  it("prepares while building, then reviews when ready", () => {
    const building = experiment({ executions: 1, status: "running" });
    expect(resolveBasePackGate(building).kind).toBe("preparing");
    expect(basePackBuilding(building)).toBe(true);
    expect(
      resolveBasePackGate(
        experiment({ executions: 1, readiness: { base_pack_ready: true, base_pack_artefact_id: "a1" } }),
      ),
    ).toEqual({ kind: "review", artefactId: "a1" });
  });
});

describe("resolvePlanGate", () => {
  it("walks author, draft, hidden", () => {
    const navigate = false;
    expect(
      resolvePlanGate({ planVersionId: null, baselineApprovedBy: null, navigateToReviewOnAuthor: navigate }).kind,
    ).toBe("author");
    expect(resolvePlanGate({ planVersionId: "p", baselineApprovedBy: null, navigateToReviewOnAuthor: true }).kind).toBe(
      "draftToReview",
    );
    expect(
      resolvePlanGate({ planVersionId: "p", baselineApprovedBy: null, navigateToReviewOnAuthor: false }).kind,
    ).toBe("draftToAccept");
    expect(resolvePlanGate({ planVersionId: "p", baselineApprovedBy: "t", navigateToReviewOnAuthor: false }).kind).toBe(
      "hidden",
    );
  });
});
