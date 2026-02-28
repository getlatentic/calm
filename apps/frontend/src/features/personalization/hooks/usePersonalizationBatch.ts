import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import { API_BASE_URL, apiFetch } from "@/shared/api/client";
import { CompilerJobStatus } from "@/features/personalization/lib/personalization";

const wsBaseUrl = (baseUrl: string) => {
  if (baseUrl.startsWith("https://")) return baseUrl.replace("https://", "wss://");
  if (baseUrl.startsWith("http://")) return baseUrl.replace("http://", "ws://");
  return baseUrl;
};

const mergeJobs = (jobs: CompilerJobStatus[], update: CompilerJobStatus) => {
  const next = jobs.slice();
  const index = next.findIndex((job) => job.job_id === update.job_id);
  if (index === -1) {
    next.unshift(update);
  } else {
    next[index] = { ...next[index], ...update };
  }
  return next;
};

export const usePersonalizationBatch = (batchId: string | null) => {
  const queryClient = useQueryClient();
  const [wsConnected, setWsConnected] = useState(false);
  const [wsError, setWsError] = useState(false);

  const jobsQuery = useQuery({
    queryKey: ["personalizationJobs", batchId],
    queryFn: () =>
      apiFetch<CompilerJobStatus[]>(`/compiler/jobs?batch_id=${batchId}&limit=200`),
    enabled: Boolean(batchId),
    refetchInterval: wsError ? 15000 : false,
  });
  const refetchJobs = jobsQuery.refetch;

  useEffect(() => {
    if (!batchId) return;
    const socket = new WebSocket(`${wsBaseUrl(API_BASE_URL)}/personalization/ws/batches/${batchId}`);
    socket.onopen = () => {
      setWsConnected(true);
      setWsError(false);
    };
    socket.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data) as CompilerJobStatus;
        queryClient.setQueryData<CompilerJobStatus[]>(
          ["personalizationJobs", batchId],
          (current) => mergeJobs(current ?? [], payload)
        );
      } catch {
        refetchJobs();
      }
    };
    socket.onerror = () => {
      setWsConnected(false);
      setWsError(true);
    };
    socket.onclose = () => {
      setWsConnected(false);
    };
    return () => {
      socket.close();
    };
  }, [batchId, queryClient, refetchJobs]);

  const jobs = useMemo(() => jobsQuery.data ?? [], [jobsQuery.data]);

  return {
    jobs,
    jobsLoading: jobsQuery.isLoading,
    jobsError: jobsQuery.isError,
    wsConnected: batchId ? wsConnected : false,
    wsError: batchId ? wsError : false,
  };
};
