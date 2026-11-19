import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  addWorkspacePlugin,
  getWorkspace,
  getWorkspacePlugins,
  getWorkspaces,
  inviteTo,
  removeMember,
  removeWorkspacePlugin,
  revokeInvite,
  type WorkspacePlugins,
} from "./api";

const MINE = ["workspaces"] as const;
const one = (id: string) => ["workspace", id] as const;

export const useMyWorkspaces = () => useQuery({ queryKey: MINE, queryFn: getWorkspaces });

/** One workspace's members and, for its owner, its open invitations, with what changes them. */
export function useWorkspace(id: string) {
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: one(id), queryFn: () => getWorkspace(id) });
  const refresh = () => void queryClient.invalidateQueries({ queryKey: one(id) });
  const invite = useMutation({ mutationFn: (email: string) => inviteTo(id, email), onSuccess: refresh });
  const revoke = useMutation({ mutationFn: (inviteId: string) => revokeInvite(id, inviteId), onSuccess: refresh });
  const remove = useMutation({ mutationFn: (userId: string) => removeMember(id, userId), onSuccess: refresh });
  return { workspace: query.data, isError: query.isError, invite, revoke, remove };
}

/** The library plugins of one workspace; its owner adds and removes them. */
export function useWorkspacePlugins(id: string) {
  const queryClient = useQueryClient();
  const key = ["workspace", id, "plugins"] as const;
  const query = useQuery({ queryKey: key, queryFn: () => getWorkspacePlugins(id) });
  const saved = (answer: WorkspacePlugins) => {
    queryClient.setQueryData(key, answer);
    // What a class offers to make, and the materials a teacher can switch, follow the plugins.
    void queryClient.invalidateQueries({ queryKey: ["contentTypes"] });
    void queryClient.invalidateQueries({ queryKey: ["teacherPreferences"] });
  };
  const change = useMutation({
    mutationFn: ({ folder, add }: { folder: string; add: boolean }) =>
      add ? addWorkspacePlugin(id, folder) : removeWorkspacePlugin(id, folder),
    onSuccess: saved,
  });
  return { plugins: query.data, change };
}
