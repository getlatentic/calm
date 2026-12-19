import type { NavGroup } from "./SidebarNav";

/** How one group of the sidebar is drawn: folded under its heading, or open with an optional heading. */
export type GroupView =
  | { group: NavGroup; hasHeading: boolean; key: number | string; kind: "open"; onRail: boolean }
  | { group: NavGroup; key: string; kind: "folded" };

/** A group stays on the folded sidebar's rail only when every row has an icon to show there. */
const fitsTheRail = (group: NavGroup): boolean => group.items.every((item) => item.icon !== undefined);

export function groupViews(groups: NavGroup[]): GroupView[] {
  return groups.map((group, index): GroupView => {
    if (group.folded && group.heading) {
      return { kind: "folded", key: group.heading, group };
    }
    const key = group.heading ?? index;
    return {
      kind: "open",
      key,
      group,
      hasHeading: Boolean(group.heading),
      onRail: !group.switcher && fitsTheRail(group),
    };
  });
}
