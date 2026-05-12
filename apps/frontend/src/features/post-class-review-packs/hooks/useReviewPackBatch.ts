import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import { API_BASE_URL, apiFetch } from "@/shared/api/client";
import { ArtefactJobStatus } from "@/features/post-class-review-packs/lib/reviewPack";

const wsBaseUrl = (baseUrl: string) => {
  if (baseUrl.startsWith("https://")) return baseUrl.replace("https://", "wss://");
  if (baseUrl.startsWith("http://")) return baseUrl.replace("http://", "ws://");
  return baseUrl;
};

const mergeJobs = (jobs: ArtefactJobStatus[], update: ArtefactJobStatus) => {
  const next = jobs.slice();
  const index = next.findIndex(
    (job) => job.artefact_build_job_id === update.artefact_build_job_id
  );
  if (index === -1) {
    next.unshift(update);
  } else {
    next[index] = { ...next[index], ...update };
  }
  return next;
};

export const useReviewPackBatch = (batchId: string | null) => {
  const queryClient = useQueryClient();
  const [wsConnected, setWsConnected] = useState(false);
  const [wsError, setWsError] = useState(false);

  const jobsQuery = useQuery({
    queryKey: ["artefactJobs", batchId],
    queryFn: () =>
      apiFetch<ArtefactJobStatus[]>(
        `/artefacts/post-class-review-packs/jobs?batch_id=${batchId}&limit=200`
      ),
    enabled: Boolean(batchId),
    refetchInterval: wsError ? 15000 : false,
  });
  const refetchJobs = jobsQuery.refetch;

  useEffect(() => {
    if (!batchId) return;
    const socket = new WebSocket(
      `${wsBaseUrl(API_BASE_URL)}/artefacts/post-class-review-packs/jobs/ws?batch_id=${batchId}`
    );
    socket.onopen = () => {
      setWsConnected(true);
      setWsError(false);
    };
    socket.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data) as ArtefactJobStatus;
        queryClient.setQueryData<ArtefactJobStatus[]>(
          ["artefactJobs", batchId],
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
