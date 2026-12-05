import { describe, expect, it, vi } from "vitest";

import type { ConditionGridRow } from "./conditionGridRows";

import { conditionRowActions } from "./conditionRowActions";

const row = (patch: Partial<ConditionGridRow>) =>
  ({ code: "C1", failed: false, isC4: false, previewHref: "/p", artefactId: "AT-1", ...patch }) as ConditionGridRow;

describe("conditionRowActions", () => {
  it("offers preview and export on a healthy run, never retry", () => {
    const onExportPack = vi.fn();
    const actions = conditionRowActions({ row: row({}), onRetry: vi.fn(), onExportPack });
    expect(actions.retry).toBeNull();
    expect(actions.previewHref).toBe("/p");
    actions.exportPack?.();
    expect(onExportPack).toHaveBeenCalledWith("AT-1");
  });

  it("offers retry only on a failed run, and nothing else", () => {
    const onRetry = vi.fn();
    const actions = conditionRowActions({ row: row({ failed: true, isC4: true }), onRetry, onExportPack: vi.fn() });
    expect(actions.retry).toBe(onRetry);
    expect(actions.previewHref).toBeNull();
    expect(actions.showReviewNote).toBe(false);
    expect(actions.exportPack).toBeNull();
  });

  it("hides retry and export when their handlers are omitted", () => {
    const actions = conditionRowActions({ row: row({ failed: true }) });
    expect(actions.retry).toBeNull();
    expect(conditionRowActions({ row: row({}) }).exportPack).toBeNull();
  });

  it("points a C4 run at Results", () => {
    expect(conditionRowActions({ row: row({ isC4: true, previewHref: null }) }).showReviewNote).toBe(true);
  });

  it("has no export without a pack", () => {
    expect(conditionRowActions({ row: row({ artefactId: null }), onExportPack: vi.fn() }).exportPack).toBeNull();
  });
});
