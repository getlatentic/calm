import type { WorkspaceSummary } from "@/features/workspaces/api";

export type SettingsLink = { href: string; label: string };
export type SettingsGroup = { heading?: string; links: SettingsLink[] };

export const SETTINGS = "/app/settings";
export const ACCOUNT = `${SETTINGS}/account`;
export const PREFERENCES = `${SETTINGS}/preferences`;
export const workspaceSettings = (id: string) => `${SETTINGS}/workspaces/${id}`;

/** The settings pages: the person's own, then one for each workspace they belong to. */
export function settingsGroups(workspaces: WorkspaceSummary[]): SettingsGroup[] {
  const groups: SettingsGroup[] = [
    {
      links: [
        { href: ACCOUNT, label: "Account" },
        { href: PREFERENCES, label: "Preferences" },
      ],
    },
  ];
  if (workspaces.length > 0) {
    groups.push({
      heading: "Workspaces",
      links: workspaces.map((workspace) => ({ href: workspaceSettings(workspace.id), label: workspace.name })),
    });
  }
  return groups;
}

/** The link that is open: the longest whose page the path is, or is under. */
export function openLink(groups: SettingsGroup[], pathname: string): string | null {
  const hrefs = groups.flatMap((group) => group.links.map((link) => link.href));
  return hrefs.filter((href) => pathname === href || pathname.startsWith(`${href}/`)).sort((a, b) => b.length - a.length)[0] ?? null;
}
