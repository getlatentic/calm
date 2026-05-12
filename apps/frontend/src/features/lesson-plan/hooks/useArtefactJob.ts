import { useCallback, useMemo, useState, useEffect } from "react";
import { useMutation } from "@tanstack/react-query";
import { apiFetch, API_BASE_URL } from "@/shared/api/client";
import {
  ArtefactJobResponse,
  ArtefactJobStatusResponse,
  artefactJobsWsUrl,
  jobStatusFromResponse,
} from "../lib/artefactJobs";
import { useJobStream } from "./useJobStream";

const createJob = (payload: {
  versionId: string;
  allowUnapproved?: boolean;
  runSync?: boolean;
}) => {
  return apiFetch<ArtefactJobResponse>("/artefacts/post-class-review-packs/jobs", {
    method: "POST",
    body: JSON.stringify({
      plan_version_id: payload.versionId,
      run_sync: payload.runSync ?? false,
      allow_unapproved: payload.allowUnapproved ?? false,
    }),
  });
};

export const useArtefactJob = (
  planVersionId?: string,
  initialCompiledArtefactId?: string
) => {
  const [compiledArtefactId, setCompiledArtefactId] = useState<string | null>(
    initialCompiledArtefactId || null
  );

  useEffect(() => {
    if (initialCompiledArtefactId) {
      setCompiledArtefactId(initialCompiledArtefactId);
    }
  }, [initialCompiledArtefactId]);
  const [artefactJobId, setArtefactJobId] = useState<string | null>(null);
  const [artefactJob, setArtefactJob] =
    useState<ArtefactJobStatusResponse | null>(null);
  const [artefactError, setArtefactError] = useState<string | null>(null);

  const compileMutation = useMutation({
    mutationFn: (payload: {
      versionId: string;
      allowUnapproved?: boolean;
      runSync?: boolean;
    }) => createJob(payload),
    onSuccess: (data, variables) => {
      setArtefactJobId(data.artefact_build_job_id);
      setArtefactJob(jobStatusFromResponse(data));
      setArtefactError(null);
      if (data.artefact_id) {
        if (planVersionId === variables.versionId) {
          setCompiledArtefactId(data.artefact_id);
        }
      }
    },
    onError: (error) => {
      setArtefactError(
        error instanceof Error ? error.message : "Artefact generation failed."
      );
    },
  });

  const handleArtefactJobUpdate = useCallback(
    (update: ArtefactJobStatusResponse) => {
      if (
        !artefactJobId ||
        update.artefact_build_job_id !== artefactJobId
      )
        return;
      setArtefactJob(update);
      if (update.artefact_id) {
        setCompiledArtefactId(update.artefact_id);
      }
    },
    [artefactJobId]
  );

  const artefactWsUrl = useMemo(
    () => artefactJobsWsUrl(API_BASE_URL, planVersionId ?? null),
    [planVersionId]
  );

  const artefactStream = useJobStream({
    url: artefactJobId ? artefactWsUrl : null,
    enabled: Boolean(artefactJobId),
    onMessage: handleArtefactJobUpdate,
  });

  const reset = useCallback(() => {
    setCompiledArtefactId(null);
    setArtefactJobId(null);
    setArtefactJob(null);
    setArtefactError(null);
  }, []);

  return {
    compile: compileMutation.mutate,
    isCompiling: compileMutation.isPending,
    compileError: artefactError || compileMutation.error,
    artefactJob,
    artefactJobId,
    compiledArtefactId,
    isStreamConnected: artefactStream.connected,
    reset,
  };
};
