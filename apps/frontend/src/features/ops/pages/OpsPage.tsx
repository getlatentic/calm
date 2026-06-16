import { useState } from "react";

import { Button } from "@/shared/components/ui/Button";
import { Card } from "@/shared/components/ui/Card";
import { Link } from "@/shared/router";

import type { ExecutionRow } from "../api";
import { useOpsActions, useOpsExecutions, useOpsHealth, useOpsTasks } from "../hooks/useOps";

const STATUS_FILTERS = ["all", "queued", "running", "succeeded", "failed", "created"] as const;
const RECOVERABLE = new Set(["queued", "failed", "created"]);
const STOPPABLE = new Set(["queued", "running", "created"]);

function StatusBadge({ status }: { status: string }) {
  const tone =
    status === "succeeded"
      ? "bg-(--sunken) text-(--success-ink)"
      : status === "failed"
        ? "bg-(--danger-tint) text-(--danger-ink)"
        : status === "running" || status === "queued"
          ? "bg-(--accent-soft) text-(--accent-deep)"
          : "bg-(--sunken) text-(--muted)";
  return (
    <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${tone}`}>
      {status}
    </span>
  );
}

export function OpsPage() {
  const health = useOpsHealth();
  const tasks = useOpsTasks();
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const executions = useOpsExecutions(statusFilter === "all" ? null : statusFilter);
  const { revokeTask, redispatch, cancel } = useOpsActions();

  const taskRows = tasks.data ?? [];
  const execRows = executions.data ?? [];

  return (
    <main className="flex w-full flex-col gap-4 py-4">
      <header className="max-w-3xl space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight text-(--ink)">Operations</h1>
        <p className="text-sm text-(--muted)">
          Worker &amp; queue health, in-flight tasks, and experiment-execution recovery. Auto-refreshes
          every few seconds.
        </p>
      </header>

      {/* Worker + queue health */}
      <Card padding="md" className="space-y-3">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-(--muted)">Workers &amp; queues</h2>
        {health.isLoading && <p className="text-sm text-(--muted)">Loading…</p>}
        {health.isError && <p className="text-sm text-(--danger-ink)">Failed to reach the ops API.</p>}
        {health.data && (
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:gap-8">
            <div className="space-y-2">
              <p className="text-xs font-medium text-(--muted)">Workers</p>
              {health.data.workers.length === 0 ? (
                <p className="text-sm text-(--danger-ink)">No workers online.</p>
              ) : (
                health.data.workers.map((w) => (
                  <div key={w.name} className="flex items-center gap-2 text-sm">
                    <span
                      className={`inline-block h-2 w-2 rounded-full ${w.online ? "bg-(--success-ink)" : "bg-(--danger-ink)"}`}
                    />
                    <span className="font-medium text-(--ink)">{w.name}</span>
                    <span className="text-(--muted)">
                      [{w.queues.join(", ") || "no queues"}] · {w.active} active / {w.reserved} reserved
                    </span>
                  </div>
                ))
              )}
            </div>
            <div className="space-y-2">
              <p className="text-xs font-medium text-(--muted)">Queue depth</p>
              {health.data.queues.map((q) => {
                const orphaned = q.queue === "celery" && q.depth > 0;
                return (
                  <div key={q.queue} className="flex items-center gap-2 text-sm">
                    <span className="font-medium text-(--ink)">{q.queue}</span>
                    <span className={orphaned ? "font-semibold text-(--danger-ink)" : "text-(--muted)"}>
                      {q.depth}
                      {orphaned ? " ⚠ unconsumed" : ""}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </Card>

      {/* In-flight tasks */}
      <Card padding="md" className="space-y-3">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-(--muted)">
          In-flight tasks ({taskRows.length})
        </h2>
        {taskRows.length === 0 ? (
          <p className="text-sm text-(--muted)">No tasks running or queued on a worker.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-xs uppercase text-(--muted)">
                <tr>
                  <th className="py-1 pr-4">Task</th>
                  <th className="py-1 pr-4">State</th>
                  <th className="py-1 pr-4">Execution</th>
                  <th className="py-1 pr-4" />
                </tr>
              </thead>
              <tbody>
                {taskRows.map((t) => (
                  <tr key={t.task_id ?? `${t.name}-${t.worker}`} className="border-t border-(--line)">
                    <td className="py-2 pr-4 font-mono text-xs">{t.name}</td>
                    <td className="py-2 pr-4">{t.state}</td>
                    <td className="py-2 pr-4 font-mono text-xs">{t.execution_id ?? "—"}</td>
                    <td className="py-2 pr-4 text-right">
                      <Button
                        variant="danger"
                        size="sm"
                        disabled={!t.task_id || revokeTask.isPending}
                        onClick={() => {
                          if (t.task_id && window.confirm(`Terminate task ${t.task_id}?`)) {
                            revokeTask.mutate(t.task_id);
                          }
                        }}
                      >
                        Terminate
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Executions */}
      <Card padding="md" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-(--muted)">Executions</h2>
          <div className="flex flex-wrap gap-1">
            {STATUS_FILTERS.map((s) => (
              <button
                key={s}
                onClick={() => setStatusFilter(s)}
                className={`rounded-full px-3 py-1 text-xs ${
                  statusFilter === s
                    ? "bg-(--accent) text-white"
                    : "bg-(--sunken) text-(--muted) hover:text-(--ink)"
                }`}
              >
                {s}
              </button>
            ))}
          </div>
        </div>
        {executions.isLoading && <p className="text-sm text-(--muted)">Loading…</p>}
        {!executions.isLoading && execRows.length === 0 && (
          <p className="text-sm text-(--muted)">No executions for this filter.</p>
        )}
        {execRows.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-xs uppercase text-(--muted)">
                <tr>
                  <th className="py-1 pr-4">Experiment</th>
                  <th className="py-1 pr-4">H</th>
                  <th className="py-1 pr-4">Status</th>
                  <th className="py-1 pr-4">Error</th>
                  <th className="py-1 pr-4" />
                </tr>
              </thead>
              <tbody>
                {execRows.map((e: ExecutionRow) => (
                  <tr key={e.execution_id} className="border-t border-(--line) align-top">
                    <td className="py-2 pr-4">
                      <Link
                        href={`/research/experiments/${e.experiment_id}/results`}
                        className="font-medium text-(--accent) hover:underline"
                      >
                        {e.experiment_code}
                      </Link>
                      <div className="font-mono text-xs text-(--muted)">{e.execution_id}</div>
                    </td>
                    <td className="py-2 pr-4">{e.hypothesis}</td>
                    <td className="py-2 pr-4">
                      <StatusBadge status={e.status} />
                    </td>
                    <td className="py-2 pr-4 max-w-xs text-xs text-(--muted)">
                      {e.error_category ? (
                        <span title={e.error_message ?? ""}>{e.error_category}</span>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="py-2 pr-4 text-right">
                      <div className="flex justify-end gap-2">
                        {RECOVERABLE.has(e.status) && (
                          <Button
                            variant="secondary"
                            size="sm"
                            disabled={redispatch.isPending}
                            onClick={() => redispatch.mutate(e.execution_id)}
                          >
                            Re-dispatch
                          </Button>
                        )}
                        {STOPPABLE.has(e.status) && (
                          <Button
                            variant="danger"
                            size="sm"
                            disabled={cancel.isPending}
                            onClick={() => {
                              if (window.confirm(`Cancel execution ${e.execution_id}?`)) {
                                cancel.mutate(e.execution_id);
                              }
                            }}
                          >
                            Cancel
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </main>
  );
}
