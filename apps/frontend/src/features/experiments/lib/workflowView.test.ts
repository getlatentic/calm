import { describe, expect, it } from "vitest";

import type { WorkflowItem, WorkflowPhase } from "./workflow";

import { workflowPhaseView, workflowProgress } from "./workflowView";

const item = (over: Partial<WorkflowItem>): WorkflowItem => ({
  id: "i",
  label: "Step",
  status: "pending",
  ...over,
});
const phase = (items: WorkflowItem[]): WorkflowPhase => ({ id: "p", title: "Phase", items });

describe("workflowPhaseView", () => {
  it("starts a finished phase collapsed and an unfinished one open", () => {
    const finished = workflowPhaseView(phase([item({ status: "done" })]), "/b");
    expect(finished).toMatchObject({ done: 1, total: 1, startsOpen: false, countClass: "text-emerald-700" });
    const unfinished = workflowPhaseView(phase([item({ status: "done" }), item({})]), "/b");
    expect(unfinished).toMatchObject({ done: 1, total: 2, startsOpen: true, countClass: "text-primary" });
  });

  it("links a row under the base and previews a done row's action", () => {
    const [row] = workflowPhaseView(
      phase([item({ status: "done", href: "/plan", action_label: "Preview" })]),
      "/b",
    ).rows;
    expect(row).toMatchObject({ linkHref: "/b/plan", actionLabel: "Preview", actionVariant: "preview" });
  });

  it("leaves a row without an href as plain text with the default action label", () => {
    const [row] = workflowPhaseView(phase([item({})]), "/b").rows;
    expect(row).toMatchObject({ linkHref: null, actionLabel: "Open", actionVariant: "primary" });
  });

  it("joins the count and reason as the detail", () => {
    const [row] = workflowPhaseView(phase([item({ count: "3/4", reason: "waiting" })]), "/b").rows;
    expect(row.detail).toBe("3/4 · waiting");
  });

  it("has no detail when there is nothing to say", () => {
    expect(workflowPhaseView(phase([item({})]), "/b").rows[0].detail).toBeNull();
  });
});

describe("workflowProgress", () => {
  const phases = [phase([item({ status: "done" }), item({}), item({}), item({})])];

  it("counts from the phases without a summary", () => {
    expect(workflowProgress(phases, undefined)).toEqual({ done: 1, total: 4, percent: 25 });
  });

  it("prefers the backend summary", () => {
    expect(workflowProgress(phases, { done: 2, total: 3, pct: 67 })).toEqual({ done: 2, total: 3, percent: 67 });
  });

  it("is zero percent with no items", () => {
    expect(workflowProgress([], undefined).percent).toBe(0);
  });
});
