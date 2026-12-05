// @vitest-environment jsdom
import { describe, expect, it } from "vitest";

import { resolvePanelPlace } from "./panelPlace";

describe("resolvePanelPlace", () => {
  it("keeps the panel in the page's own column outside a frame", () => {
    expect(resolvePanelPlace(undefined)).toEqual({ kind: "ownColumn" });
  });

  it("waits for the frame's column while it does not exist", () => {
    expect(resolvePanelPlace(null)).toEqual({ kind: "frameColumn", slot: null });
  });

  it("puts the panel in the frame's column once it exists", () => {
    const slot = document.createElement("div");
    expect(resolvePanelPlace(slot)).toEqual({ kind: "frameColumn", slot });
  });
});
