import { apiFetch } from "@/shared/api/client";
import { type Page, PAGE_SIZE } from "@/shared/api/page";

/** A process running jobs, as it last reported itself. */
export type RunnerInfo = {
  online: boolean;
  runner: string;
  running: number;
  seen_at: null | string;
  slots: number;
  started_at: null | string;
};

export type JobState = "cancelled" | "failed" | "queued" | "running" | "succeeded";

/** Whether jobs are being run: the runners seen, and what is waiting on them. */
export type OpsHealth = {
  counts: Record<JobState, number>;
  oldest_queued_age_seconds: null | number;
  /** The runners online now. */
  runners: RunnerInfo[];
  slots_per_runner: number;
  /** Runners that stopped within the last day. */
  stopped_runners: number;
};

export type JobRow = {
  attempts: number;
  created_at: null | string;
  finished_at: null | string;
  job_id: string;
  kind: string;
  last_error: null | string;
  runner: null | string;
  started_at: null | string;
  state: JobState;
  subject: null | string;
};

export type ExecutionRow = {
  attempt_number: number;
  created_at: null | string;
  error_category: null | string;
  error_message: null | string;
  execution_id: string;
  experiment_code: string;
  experiment_id: string;
  hypothesis: string;
  status: string;
  updated_at: null | string;
};

export type OpsActionResponse = {
  cancelled_job_ids?: string[];
  detail?: null | string;
  execution_id?: null | string;
  ok: boolean;
  status?: null | string;
};

const post = (path: string) =>
  apiFetch<OpsActionResponse>(path, { method: "POST" });

function query(params: Record<string, null | string | undefined>): string {
  const present = Object.entries(params).filter(
    (entry): entry is [string, string] => Boolean(entry[1]),
  );
  return new URLSearchParams(present).toString();
}

export const opsApi = {
  health: () => apiFetch<OpsHealth>("/ops/health"),
  jobs: (state: null | string, page: number) =>
    apiFetch<Page<JobRow>>(`/ops/jobs?${query({ state, page: String(page), page_size: String(PAGE_SIZE) })}`),
  executions: (status: null | string, page: number) =>
    apiFetch<Page<ExecutionRow>>(
      `/ops/executions?${query({ status, page: String(page), page_size: String(PAGE_SIZE) })}`,
    ),
  cancelJob: (jobId: string) => post(`/ops/jobs/${encodeURIComponent(jobId)}/cancel`),
  redispatch: (executionId: string) =>
    post(`/ops/executions/${encodeURIComponent(executionId)}/redispatch`),
  cancel: (executionId: string) =>
    post(`/ops/executions/${encodeURIComponent(executionId)}/cancel`),
};
