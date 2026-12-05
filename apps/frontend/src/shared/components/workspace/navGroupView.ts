import type { NavGroup } from "./SidebarNav";

/** How one group of the sidebar is drawn: folded under its heading, or open with an optional heading. */
export type GroupView =
  | { group: NavGroup; hasHeading: boolean; key: number | string; kind: "open" }
  | { group: NavGroup; key: string; kind: "folded" };

export function groupViews(groups: NavGroup[]): GroupView[] {
  return groups.map((group, index): GroupView => {
    if (group.folded && group.heading) {
      return { kind: "folded", key: group.heading, group };
    }
    return { kind: "open", key: group.heading ?? index, group, hasHeading: Boolean(group.heading) };
  });
}
