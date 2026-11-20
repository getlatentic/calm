import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { opsApi } from "../api";

const OPS_KEY = ["ops"] as const;
const POLL_MS = 5000;

export function useOpsHealth() {
  return useQuery({
    queryKey: [...OPS_KEY, "health"],
    queryFn: opsApi.health,
    refetchInterval: POLL_MS,
  });
}

// The page on screen stays while the next one loads, so paging does not flash empty.
export function useOpsJobs(state: string | null, page: number) {
  return useQuery({
    queryKey: [...OPS_KEY, "jobs", state ?? "all", page],
    queryFn: () => opsApi.jobs(state, page),
    refetchInterval: POLL_MS,
    placeholderData: keepPreviousData,
  });
}

export function useOpsExecutions(status: string | null, page: number) {
  return useQuery({
    queryKey: [...OPS_KEY, "executions", status ?? "all", page],
    queryFn: () => opsApi.executions(status, page),
    refetchInterval: POLL_MS,
    placeholderData: keepPreviousData,
  });
}

/** Mutations for the action buttons; each refreshes every ops query on success. */
export function useOpsActions() {
  const queryClient = useQueryClient();
  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: OPS_KEY });
  };
  return {
    cancelJob: useMutation({ mutationFn: opsApi.cancelJob, onSuccess: invalidate }),
    redispatch: useMutation({ mutationFn: opsApi.redispatch, onSuccess: invalidate }),
    cancel: useMutation({ mutationFn: opsApi.cancel, onSuccess: invalidate }),
  };
}
