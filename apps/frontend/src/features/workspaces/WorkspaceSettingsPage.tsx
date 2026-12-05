import { SettingsSection } from "@/features/settings/components/SettingsSection";
import { workspaceSettings } from "@/features/settings/settingsNav";
import { TabBar } from "@/shared/components/ui/TabBar";
import { assertNever } from "@/shared/lib/assertNever";

import { useMyWorkspaces, useWorkspace } from "./useWorkspaces";
import { WorkspaceClassList } from "./WorkspaceClassList";
import { WorkspaceMembers } from "./WorkspaceMembers";
import { WorkspacePluginList } from "./WorkspacePluginList";

export const WORKSPACE_TABS = [
  {
    tab: "members",
    label: "Members",
    description: "The teachers in this workspace. Its owner invites and removes them.",
  },
  { tab: "classes", label: "Classes", description: "The workspace's classes, and who teaches each subject." },
  { tab: "plugins", label: "Plugins", description: "The library plugins this workspace's lessons can use." },
] as const;

export type WorkspaceTab = (typeof WORKSPACE_TABS)[number]["tab"];

const tabLinks = (workspaceId: string, openTab: WorkspaceTab) =>
  WORKSPACE_TABS.map((each) => ({
    href: `${workspaceSettings(workspaceId)}/${each.tab}`,
    label: each.label,
    active: each.tab === openTab,
  }));

function WorkspaceClasses({ workspaceId }: { workspaceId: string }) {
  const { workspace } = useWorkspace(workspaceId);
  const members = workspace?.members ?? [];
  return <WorkspaceClassList members={members} workspaceId={workspaceId} />;
}

function TabPanel({ tab, workspaceId }: { tab: WorkspaceTab; workspaceId: string }) {
  switch (tab) {
    case "classes":
      return <WorkspaceClasses workspaceId={workspaceId} />;
    case "members":
      return <WorkspaceMembers workspaceId={workspaceId} />;
    case "plugins":
      return <WorkspacePluginList workspaceId={workspaceId} />;
    default:
      return assertNever(tab);
  }
}

/** ``/app/settings/workspaces/:id/:tab``: one workspace's members, classes or plugins, a tab each. */
export function WorkspaceSettingsPage({ workspaceId, tab }: { tab: WorkspaceTab; workspaceId: string }) {
  const { data: workspaces } = useMyWorkspaces();
  const summary = workspaces?.find((workspace) => workspace.id === workspaceId);
  const open = WORKSPACE_TABS.find((each) => each.tab === tab) ?? WORKSPACE_TABS[0];
  const title = summary?.name ?? "Workspace";
  const links = tabLinks(workspaceId, open.tab);
  return (
    <SettingsSection description={open.description} title={title}>
      <TabBar label="Workspace" tabs={links} />
      <TabPanel tab={open.tab} workspaceId={workspaceId} />
    </SettingsSection>
  );
}
