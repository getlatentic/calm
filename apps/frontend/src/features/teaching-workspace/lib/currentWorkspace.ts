import type { TeachingWorkspace } from "../types";

/** The class a signed-in person picked in this tab, and who picked it. */
export type PickedWorkspace = {
  userId: string;
  workspaceId: string;
}

/** The pick of this person in this tab, else the class they last used. */
export function selectedWorkspaceId(
  picked: PickedWorkspace | null,
  userId: string | null,
  lastUsed: string | null,
): string | null {
  return picked && picked.userId === userId ? picked.workspaceId : lastUsed;
}

/** The selected class; the primary class when it is not among the listed ones, else the first. */
export function currentWorkspaceOf(workspaces: TeachingWorkspace[], selectedId: string | null): TeachingWorkspace | null {
  return (
    workspaces.find((workspace) => workspace.id === selectedId) ||
    workspaces.find((workspace) => workspace.is_primary) ||
    workspaces[0] ||
    null
  );
}
