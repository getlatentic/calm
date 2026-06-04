"use client";

import Link from "next/link";

import { Card } from "@/shared/components/ui/Card";

import { ExperimentExecution, executionStatusTone } from "../lib/experiments";

type ExperimentExecutionHistoryProps = {
  executions: ExperimentExecution[];
  selectedExecutionId: string | null;
  onSelect: (executionId: string) => void;
  title?: string;
  backHref?: string;
};

export function ExperimentExecutionHistory({
  executions,
  selectedExecutionId,
  onSelect,
  title = "Attempts by hypothesis",
  backHref,
}: ExperimentExecutionHistoryProps) {
  return (
    <Card padding="lg">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--muted)]">
            Execution history
          </p>
          <h3 className="text-lg font-semibold text-[color:var(--ink)]">
            {title}
          </h3>
        </div>
        <span className="text-sm text-[color:var(--muted)]">{executions.length} executions</span>
      </div>

      {executions.length === 0 ? (
        <p className="text-sm text-[color:var(--muted)]">
          No executions have been launched yet.
        </p>
      ) : (
        <div className="space-y-3">
          {executions.map((execution) => {
            const active = execution.execution_id === selectedExecutionId;
            return (
              <button
                key={execution.execution_id}
                type="button"
                onClick={() => onSelect(execution.execution_id)}
                className={`w-full rounded-2xl border px-4 py-3 text-left transition ${
                  active
                    ? "border-[color:var(--accent)] bg-[color:var(--accent-soft)]"
                    : "border-[color:var(--line)] bg-(--surface) hover:border-[color:var(--accent-soft)]"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-[color:var(--ink)]">
                      {execution.hypothesis} · Attempt {execution.attempt_number}
                    </p>
                    <p className="text-xs text-[color:var(--muted)]">
                      {execution.execution_id}
                    </p>
                  </div>
                  <span
                    className={`rounded-none px-3 py-1 text-xs font-semibold capitalize ${executionStatusTone(
                      execution.status
                    ) === "danger"
                      ? "bg-(--danger-tint) text-(--danger-ink)"
                      : executionStatusTone(execution.status) === "warning"
                      ? "bg-(--warning-tint) text-(--warning-ink)"
                      : executionStatusTone(execution.status) === "success"
                      ? "bg-(--success-tint) text-(--success-ink)"
                      : "bg-(--sunken) text-(--ink-2)"}`}
                  >
                    {execution.status}
                  </span>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-[color:var(--muted)]">
                  <span>Focal cases: {execution.focal_case_count ?? 0}</span>
                  {execution.started_at && <span>Started {execution.started_at}</span>}
                  {execution.finished_at && <span>Finished {execution.finished_at}</span>}
                  {execution.error_message && (
                    <span className="text-(--danger-ink)">{execution.error_message}</span>
                  )}
                </div>
              </button>
            );
          })}
          {backHref && (
            <div className="pt-2">
              <Link
                className="text-sm font-semibold text-[color:var(--accent-deep)] hover:underline"
                href={backHref}
              >
                Back to list
              </Link>
            </div>
          )}
        </div>
      )}
    </Card>
  );
}
