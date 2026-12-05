import { describe, expect, it } from "vitest";

import { panelTabs } from "./panelTabs";

describe("panelTabs", () => {
  it("lists Agent first, then Needs you, and brings the chosen one forward", () => {
    const tabs = panelTabs({ needsCount: 0, tab: "needs", idPrefix: "p" });
    expect(tabs.map((t) => [t.name, t.label, t.selected, t.hidden])).toEqual([
      ["agent", "Agent", false, true],
      ["needs", "Needs you", true, false],
    ]);
  });

  it("counts the waiting decisions in the label", () => {
    expect(panelTabs({ needsCount: 3, tab: "agent", idPrefix: "p" })[1].label).toBe("Needs you · 3");
  });

  it("ties each tab to its panel by id", () => {
    expect(panelTabs({ needsCount: 0, tab: "agent", idPrefix: ":r1:" })[0]).toMatchObject({
      tabId: ":r1:-agent-tab",
      panelId: ":r1:-agent-panel",
    });
  });
});
