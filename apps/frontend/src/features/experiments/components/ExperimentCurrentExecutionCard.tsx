"use client";

import Link from "next/link";

import { Button } from "@/shared/components/ui/Button";
import { Card } from "@/shared/components/ui/Card";

import { ExperimentExecution, Hypothesis, conditionCodesForHypothesis } from "../lib/experiments";

type ExperimentCurrentExecutionCardProps = {
  execution: ExperimentExecution | null;
  isExporting: boolean;
  onExport: () => void;
  refreshHref?: string;
};

/** Summarizes the currently selected execution and its export action. */
export function ExperimentCurrentExecutionCard({
  execution,
  isExporting,
  onExport,
  refreshHref = "/research",
}: ExperimentCurrentExecutionCardProps) {
  const selectedHypothesis = (execution?.hypothesis ?? "H1") as Hypothesis;

  return (
    <Card variant="glass" padding="lg" className="space-y-4">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--muted)]">
          Current execution
        </p>
        <h3
          className="mt-1 text-lg font-semibold text-[color:var(--ink)]"
          title={execution?.execution_id ?? undefined}
        >
          {execution
            ? `${execution.hypothesis} attempt ${execution.attempt_number}`
            : "No execution selected"}
        </h3>
        {execution ? (
          <p
            className="mt-0.5 font-mono text-xs text-[color:var(--muted)]"
            title={execution.execution_id}
          >
            {/* Short id, full id available on hover */}
            {execution.execution_id.length > 18
              ? `${execution.execution_id.slice(0, 10)}…${execution.execution_id.slice(-6)}`
              : execution.execution_id}
          </p>
        ) : null}
      </div>
      {execution ? (
        <div className="space-y-3 text-sm text-[color:var(--muted)]">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-none bg-[color:var(--accent-soft)] px-3 py-1 text-xs font-semibold text-[color:var(--accent-deep)]">
              {execution.hypothesis}
            </span>
            <span className="rounded-none bg-(--sunken) px-3 py-1 text-xs font-semibold text-(--ink-2)">
              Attempt {execution.attempt_number}
            </span>
            <span className="rounded-none bg-(--sunken) px-3 py-1 text-xs font-semibold text-(--ink-2)">
              {execution.status}
            </span>
          </div>
          <p>Condition set: {conditionCodesForHypothesis(selectedHypothesis).join(", ")}</p>
          {execution.error_message && <p className="text-(--danger-ink)">{execution.error_message}</p>}
          <div className="flex flex-wrap gap-3">
            <Button isLoading={isExporting} onClick={onExport} size="sm" variant="secondary">
              Export packets
            </Button>
            <Link
              className="inline-flex items-center rounded-none border border-[color:var(--line)] px-4 py-2 text-sm font-semibold text-[color:var(--accent-deep)] hover:border-[color:var(--accent)]"
              href={refreshHref}
            >
              Refresh detail
            </Link>
          </div>
        </div>
      ) : (
        <p className="text-sm text-[color:var(--muted)]">
          Launch an execution to inspect its condition runs, focal cases, and packets.
        </p>
      )}
    </Card>
  );
}
