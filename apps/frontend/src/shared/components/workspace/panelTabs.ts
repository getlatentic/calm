import type { PanelTabName } from "./useRightPanelTab";

/** The right panel's tabs, in order, with the ids that tie each tab to its panel and which one is forward. */
export function panelTabs(input: { idPrefix: string; needsCount: number; tab: PanelTabName; }) {
  const { needsCount, tab, idPrefix } = input;
  const tabs: { label: string; name: PanelTabName; }[] = [
    { name: "agent", label: "Agent" },
    { name: "needs", label: needsCount > 0 ? `Needs you · ${needsCount}` : "Needs you" },
  ];
  return tabs.map(({ name, label }) => ({
    name,
    label,
    tabId: `${idPrefix}-${name}-tab`,
    panelId: `${idPrefix}-${name}-panel`,
    selected: tab === name,
    hidden: tab !== name,
  }));
}
