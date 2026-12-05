import type { NavItem } from "./SidebarNav";

/** How a row behaves: shown but not openable, a link to a page, or a button that acts. */
export type RowKind = { href: string; kind: "link" } | { kind: "action" } | { kind: "disabled" };

export function rowKind(item: Pick<NavItem, "disabled" | "href">): RowKind {
  if (item.disabled) {
    return { kind: "disabled" };
  }
  if (item.href) {
    return { kind: "link", href: item.href };
  }
  return { kind: "action" };
}
