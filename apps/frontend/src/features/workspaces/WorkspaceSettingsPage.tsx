import { SettingsSection } from "@/features/settings/components/SettingsSection";
import { workspaceSettings } from "@/features/settings/settingsNav";
import { TabBar } from "@/shared/components/ui/TabBar";

import { useMyWorkspaces, useWorkspace } from "./useWorkspaces";
import { WorkspaceClassList } from "./WorkspaceClassList";
import { WorkspaceMembers } from "./WorkspaceMembers";
import { WorkspacePluginList } from "./WorkspacePluginList";

export const WORKSPACE_TABS = [
  { tab: "members", label: "Members", description: "The teachers in this workspace. Its owner invites and removes them." },
  { tab: "classes", label: "Classes", description: "The workspace's classes, and who teaches each subject." },
  { tab: "plugins", label: "Plugins", description: "The library plugins this workspace's lessons can use." },
] as const;

export type WorkspaceTab = (typeof WORKSPACE_TABS)[number]["tab"];

/** ``/app/settings/workspaces/:id/:tab``: one workspace's members, classes or plugins, a tab each. */
export function WorkspaceSettingsPage({ workspaceId, tab }: { workspaceId: string; tab: WorkspaceTab }) {
  const { data: workspaces } = useMyWorkspaces();
  const summary = workspaces?.find((workspace) => workspace.id === workspaceId);
  const open = WORKSPACE_TABS.find((each) => each.tab === tab) ?? WORKSPACE_TABS[0];
  return (
    <SettingsSection title={summary?.name ?? "Workspace"} description={open.description}>
      <TabBar
        label="Workspace"
        tabs={WORKSPACE_TABS.map((each) => ({
          href: `${workspaceSettings(workspaceId)}/${each.tab}`,
          label: each.label,
          active: each.tab === open.tab,
        }))}
      />
      {open.tab === "members" ? <WorkspaceMembers workspaceId={workspaceId} /> : null}
      {open.tab === "classes" ? <WorkspaceClasses workspaceId={workspaceId} /> : null}
      {open.tab === "plugins" ? <WorkspacePluginList workspaceId={workspaceId} /> : null}
    </SettingsSection>
  );
}

function WorkspaceClasses({ workspaceId }: { workspaceId: string }) {
  const { workspace } = useWorkspace(workspaceId);
  return <WorkspaceClassList workspaceId={workspaceId} members={workspace?.members ?? []} />;
}
