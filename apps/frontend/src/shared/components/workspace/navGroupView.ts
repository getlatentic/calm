import type { NavGroup } from "./SidebarNav";

/** How one group of the sidebar is drawn: folded under its heading, or open with an optional heading. */
export type GroupView =
  | { kind: "folded"; key: string; group: NavGroup }
  | { kind: "open"; key: string | number; group: NavGroup; hasHeading: boolean };

export function groupViews(groups: NavGroup[]): GroupView[] {
  return groups.map((group, index): GroupView => {
    if (group.folded && group.heading) return { kind: "folded", key: group.heading, group };
    return { kind: "open", key: group.heading ?? index, group, hasHeading: Boolean(group.heading) };
  });
}
