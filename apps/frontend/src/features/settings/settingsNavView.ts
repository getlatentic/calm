import { openLink, type SettingsGroup } from "./settingsNav";

export type NavLinkView = { href: string; label: string; open: boolean };
export type NavGroupView = { key: string; heading: string | undefined; links: NavLinkView[] };

/** The settings navigation as drawn: each group keyed, each link marked open when it is the page shown. */
export function navGroupsView(groups: SettingsGroup[], pathname: string): NavGroupView[] {
  const open = openLink(groups, pathname);
  return groups.map((group, index) => ({
    key: group.heading ?? String(index),
    heading: group.heading,
    links: group.links.map((link) => ({ ...link, open: link.href === open })),
  }));
}
