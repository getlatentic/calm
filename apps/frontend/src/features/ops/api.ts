import { apiFetch } from "@/shared/api/client";

export type WorkerInfo = {
  name: string;
  online: boolean;
  queues: string[];
  active: number;
  reserved: number;
};

export type QueueDepth = { queue: string; depth: number };

export type OpsHealth = { workers: WorkerInfo[]; queues: QueueDepth[] };

export type TaskInfo = {
  task_id: string | null;
  name: string | null;
  worker: string;
  state: string;
  args: string | null;
  execution_id: string | null;
};

export type ExecutionRow = {
  execution_id: string;
  experiment_id: string;
  experiment_code: string;
  hypothesis: string;
  status: string;
  attempt_number: number;
  error_category: string | null;
  error_message: string | null;
  created_at: string | null;
  updated_at: string | null;
};

export type OpsActionResponse = {
  ok: boolean;
  detail?: string | null;
  execution_id?: string | null;
  status?: string | null;
  revoked_task_id?: string | null;
};

const post = (path: string) =>
  apiFetch<OpsActionResponse>(path, { method: "POST" });

export const opsApi = {
  health: () => apiFetch<OpsHealth>("/ops/health"),
  tasks: () => apiFetch<TaskInfo[]>("/ops/tasks"),
  executions: (status?: string | null, limit = 50) => {
    const params = new URLSearchParams();
    if (status) params.set("status", status);
    params.set("limit", String(limit));
    return apiFetch<ExecutionRow[]>(`/ops/executions?${params.toString()}`);
  },
  revokeTask: (taskId: string) =>
    post(`/ops/tasks/${encodeURIComponent(taskId)}/revoke`),
  redispatch: (executionId: string) =>
    post(`/ops/executions/${encodeURIComponent(executionId)}/redispatch`),
  cancel: (executionId: string) =>
    post(`/ops/executions/${encodeURIComponent(executionId)}/cancel`),
};
