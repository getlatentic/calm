import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  addWorkspacePlugin,
  type Assignment,
  getTeaching,
  getWorkspace,
  getWorkspacePlugins,
  getWorkspaces,
  inviteTo,
  removeMember,
  removeWorkspacePlugin,
  renameClass,
  revokeInvite,
  setTeaching,
  type WorkspacePlugins,
  type WorkspaceTeaching,
} from "./api";

const MINE = ["workspaces"] as const;
const one = (id: string) => ["workspace", id] as const;

export const useMyWorkspaces = () => useQuery({ queryKey: MINE, queryFn: getWorkspaces });

/** One workspace's members and, for its owner, its open invitations, with what changes them. */
export function useWorkspace(id: string) {
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: one(id), queryFn: () => getWorkspace(id) });
  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: one(id) });
  };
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
    mutationFn: ({ folder, add }: { add: boolean; folder: string; }) =>
      add ? addWorkspacePlugin(id, folder) : removeWorkspacePlugin(id, folder),
    onSuccess: saved,
  });
  return { plugins: query.data, isError: query.isError, change };
}

export const teachingKey = (id: string) => ["workspace", id, "teaching"] as const;

/** A workspace's classes and who teaches each subject, with the owner's way to change it. */
export function useWorkspaceTeaching(id: string) {
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: teachingKey(id), queryFn: () => getTeaching(id), enabled: Boolean(id) });
  const assign = useMutation({
    mutationFn: (change: Assignment) => setTeaching(id, change),
    onSuccess: (answer: WorkspaceTeaching) => {
      queryClient.setQueryData(teachingKey(id), answer);
      // What each teacher teaches decides the classes they open.
      void queryClient.invalidateQueries({ queryKey: ["teaching", "workspaces"] });
    },
  });
  const rename = useMutation({
    mutationFn: ({ classId, name }: { classId: string; name: string }) => renameClass(id, classId, name),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: teachingKey(id) });
      // The class's name is in the sidebar, the crumbs and every page that names the class.
      void queryClient.invalidateQueries({ queryKey: ["teaching", "workspaces"] });
    },
  });
  return { teaching: query.data, isError: query.isError, assign, rename };
}
