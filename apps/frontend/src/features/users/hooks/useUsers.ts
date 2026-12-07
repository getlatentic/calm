import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { usePagedQuery } from "@/shared/api/usePagedQuery";

import type { StaffRole, UserCreateRequest } from "../types";

import { changeUserRole, createUser, issueAccessCode, listPickableLearners, listUsers } from "../api";

/** Every role: a toggle cannot carry an empty value. */
export const ALL_ROLES = "all";

/**
 * The users list, a page at a time, narrowed by role and, for students, by experiment.
 * Leaving the student filter drops the experiment, which only students take part in.
 */
export function useUserList() {
  const [role, setRole] = useState(ALL_ROLES);
  const [experimentId, setExperimentId] = useState("");
  const roleFilter = role === ALL_ROLES ? null : role;
  const { query, page, setPage } = usePagedQuery({
    queryKey: ["users"],
    filters: [roleFilter, experimentId || null],
    fetchPage: (next) => listUsers(roleFilter, experimentId || null, next),
  });
  const chooseRole = (next: string) => {
    setRole(next);
    if (next !== "student") {
      setExperimentId("");
    }
  };
  return { query, page, setPage, role, chooseRole, experimentId, chooseExperiment: setExperimentId };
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
    mutationFn: ({ userId, role }: { role: StaffRole; userId: string }) => changeUserRole(userId, role),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["users"] });
    },
  });
}

/** Makes a new access code for a user. */
export function useIssueAccessCode() {
  return useMutation({ mutationFn: (userId: string) => issueAccessCode(userId) });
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
