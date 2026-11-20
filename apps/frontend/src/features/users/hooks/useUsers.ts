import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { changeUserRole, createUser, listPickableLearners, listUsers } from "../api";
import type { StaffRole, UserCreateRequest } from "../types";

/** One page of users with optional role + experiment filters (admin-only on the backend). */
export function useUsers(role: string | null, experimentId: string | null, page: number) {
  return useQuery({
    queryKey: ["users", role ?? "all", experimentId ?? "any", page],
    queryFn: () => listUsers(role, experimentId, page),
    staleTime: 30_000,
    placeholderData: keepPreviousData,
  });
}

/** Creates a user and invalidates the cached list so the new row appears. */
export function useCreateUser() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: UserCreateRequest) => createUser(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["users"] });
    },
  });
}

/** Changes a staff member's role and refreshes the list. */
export function useChangeUserRole() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ userId, role }: { userId: string; role: StaffRole }) =>
      changeUserRole(userId, role),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["users"] });
    },
  });
}

/** Lists learner profiles for the student-login picker. */
export function usePickableLearners(enabled: boolean) {
  return useQuery({
    queryKey: ["pickableLearners"],
    queryFn: listPickableLearners,
    enabled,
    staleTime: 30_000,
  });
}
