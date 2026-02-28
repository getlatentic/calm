import { useCallback, useMemo, useState, useEffect } from "react";
import { useMutation } from "@tanstack/react-query";
import { apiFetch, API_BASE_URL } from "@/shared/api/client";
import {
  CompilerJobResponse,
  CompilerJobStatusResponse,
  compilerJobsWsUrl,
  jobStatusFromResponse,
} from "../lib/compilerJobs";
import { useJobStream } from "./useJobStream";

const ListJobs = (payload: {
  versionId: string;
  allowUnapproved?: boolean;
  runSync?: boolean;
}) => {
  return apiFetch<CompilerJobResponse>("/compiler/jobs", {
    method: "POST",
    body: JSON.stringify({
      plan_version_id: payload.versionId,
      run_sync: payload.runSync ?? false,
      allow_unapproved: payload.allowUnapproved ?? false,
    }),
  });
};

export const usePlanCompiler = (
  planVersionId?: string,
  initialCompiledPackId?: string
) => {
  const [compiledPackId, setCompiledPackId] = useState<string | null>(
    initialCompiledPackId || null
  );

  useEffect(() => {
    if (initialCompiledPackId) {
      setCompiledPackId(initialCompiledPackId);
    }
  }, [initialCompiledPackId]);
  const [compileJobId, setCompileJobId] = useState<string | null>(null);
  const [compileJob, setCompileJob] =
    useState<CompilerJobStatusResponse | null>(null);
  const [compileError, setCompileError] = useState<string | null>(null);

  const compileMutation = useMutation({
    mutationFn: (payload: {
      versionId: string;
      allowUnapproved?: boolean;
      runSync?: boolean;
    }) => ListJobs(payload),
    onSuccess: (data, variables) => {
      setCompileJobId(data.job_id);
      setCompileJob(jobStatusFromResponse(data));
      setCompileError(null);
      if (data.pack_id) {
        if (planVersionId === variables.versionId) {
          setCompiledPackId(data.pack_id);
        }
      }
    },
    onError: (error) => {
      setCompileError(
        error instanceof Error ? error.message : "Compile failed."
      );
    },
  });

  const handleCompilerJobUpdate = useCallback(
    (update: CompilerJobStatusResponse) => {
      if (!compileJobId || update.job_id !== compileJobId) return;
      setCompileJob(update);
      if (update.pack_id) {
        setCompiledPackId(update.pack_id);
      }
    },
    [compileJobId]
  );

  const compilerWsUrl = useMemo(
    () => compilerJobsWsUrl(API_BASE_URL, planVersionId ?? null),
    [planVersionId]
  );

  const compilerStream = useJobStream({
    url: compileJobId ? compilerWsUrl : null,
    enabled: Boolean(compileJobId),
    onMessage: handleCompilerJobUpdate,
  });

  return {
    compile: compileMutation.mutate,
    isCompiling: compileMutation.isPending,
    compileError: compileError || compileMutation.error,
    compileJob,
    compileJobId,
    compiledPackId,
    isStreamConnected: compilerStream.connected,
    reset: () => {
      setCompiledPackId(null);
      setCompileJobId(null);
      setCompileJob(null);
      setCompileError(null);
    },
  };
};
