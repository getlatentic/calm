import { describe, expect, it } from "vitest";

import { setupView } from "./setupView";

describe("setupView", () => {
  it("offers the choices before anything is chosen", () => {
    expect(setupView({ open: true, step: "off", ready: null })).toMatchObject({
      dialogOpen: true,
      choosing: true,
      failed: false,
      isReady: false,
      summary: "",
    });
  });

  it("hides the dialog while the camera calibrates", () => {
    expect(setupView({ open: true, step: "calibrating", ready: null }).dialogOpen).toBe(false);
    expect(setupView({ open: false, step: "off", ready: null }).dialogOpen).toBe(false);
  });

  it("offers a retry when the camera failed", () => {
    expect(setupView({ open: true, step: "failed", ready: null })).toMatchObject({ choosing: false, failed: true });
  });

  it("summarises a settled choice and stops offering the choices", () => {
    const view = setupView({ open: true, step: "off", ready: { sensor: "none", quality: "declined" } });
    expect(view.choosing).toBe(false);
    expect(view.isReady).toBe(true);
    expect(view.summary).not.toBe("");
  });
});
