import { describe, expect, it, vi } from "vitest";

import { loadedPlanView, planMenuItems } from "./loadedPlanView";

const base = { editing: false, withdrawing: false, lastChange: null, selection: null, selectionRect: null };

describe("loadedPlanView", () => {
  it("opens an approved plan on the agent, and any other on what needs the teacher", () => {
    expect(loadedPlanView({ ...base, standing: "approved" }).defaultTab).toBe("agent");
    expect(loadedPlanView({ ...base, standing: "open" }).defaultTab).toBe("needs");
    expect(loadedPlanView({ ...base, standing: "rejected" }).defaultTab).toBe("needs");
  });

  it("offers editing only while the plan is open and not already being edited", () => {
    expect(loadedPlanView({ ...base, standing: "open" }).canEdit).toBe(true);
    expect(loadedPlanView({ ...base, standing: "open", editing: true }).canEdit).toBe(false);
    expect(loadedPlanView({ ...base, standing: "approved" }).canEdit).toBe(false);
    expect(loadedPlanView({ ...base, standing: "approved" }).canEditSelection).toBe(false);
  });

  it("shows what the agent changed only on an open plan that is not being edited", () => {
    const lastChange = { number: 2 };
    expect(loadedPlanView({ ...base, standing: "open", lastChange }).banner).toBe(lastChange);
    expect(loadedPlanView({ ...base, standing: "open", lastChange, editing: true }).banner).toBeNull();
    expect(loadedPlanView({ ...base, standing: "approved", lastChange }).banner).toBeNull();
  });

  it("shows the selection bubble only with a selection and a place for it, outside editing", () => {
    const rect = { top: 1 };
    const withSelection = { ...base, standing: "open" as const, selection: { text: "x" }, selectionRect: rect };
    expect(loadedPlanView(withSelection).bubbleRect).toBe(rect);
    expect(loadedPlanView({ ...withSelection, editing: true }).bubbleRect).toBeNull();
    expect(loadedPlanView({ ...withSelection, selection: null }).bubbleRect).toBeNull();
    expect(loadedPlanView({ ...withSelection, selectionRect: null }).bubbleRect).toBeNull();
  });

  it("shows the withdraw form only while an approved plan is being withdrawn", () => {
    expect(loadedPlanView({ ...base, standing: "approved", withdrawing: true }).showWithdraw).toBe(true);
    expect(loadedPlanView({ ...base, standing: "open", withdrawing: true }).showWithdraw).toBe(false);
    expect(loadedPlanView({ ...base, standing: "approved" }).showWithdraw).toBe(false);
  });
});

describe("planMenuItems", () => {
  it("offers to withdraw an approved plan and to write a new version, each with its handler", () => {
    const handlers = { withdraw: vi.fn(), rewrite: vi.fn() };
    const items = planMenuItems("approved", true, handlers);
    expect(items.map((item) => item.label)).toEqual(["Withdraw approval", "Write a new version"]);
    items.forEach((item) => item.onSelect());
    expect(handlers.withdraw).toHaveBeenCalledTimes(1);
    expect(handlers.rewrite).toHaveBeenCalledTimes(1);
  });

  it("offers nothing on a closed plan", () => {
    expect(planMenuItems("rejected", true, { withdraw: vi.fn(), rewrite: vi.fn() })).toEqual([]);
  });
});
