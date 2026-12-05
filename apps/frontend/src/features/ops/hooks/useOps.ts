import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { usePagedQuery } from "@/shared/api/usePagedQuery";

import { opsApi } from "../api";
import { stateFilter } from "../services/jobStates";

const OPS_KEY = ["ops"] as const;
const POLL_MS = 5000;

export function useOpsHealth() {
  return useQuery({
    queryKey: [...OPS_KEY, "health"],
    queryFn: opsApi.health,
    refetchInterval: POLL_MS,
  });
}

/** One page of jobs, narrowed to a state ("all" for every state). */
export function useOpsJobs(state: string) {
  return usePagedQuery({
    queryKey: [...OPS_KEY, "jobs"],
    filters: [state],
    fetchPage: (page) => opsApi.jobs(stateFilter(state), page),
    refetchInterval: POLL_MS,
  });
}

/** One page of experiment runs, narrowed to a status ("all" for every status). */
export function useOpsRuns(status: string) {
  return usePagedQuery({
    queryKey: [...OPS_KEY, "runs"],
    filters: [status],
    fetchPage: (page) => opsApi.executions(stateFilter(status), page),
    refetchInterval: POLL_MS,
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
