import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { getWorkspace, getWorkspaces, inviteTo, removeMember, revokeInvite } from "./api";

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
