import { Button } from "@/shared/components/ui/button";
import { Card } from "@/shared/components/ui/card";
import { Link } from "@/shared/router";

import type { ExecutionRow } from "../api";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";

const STATUS_FILTERS = ["all", "queued", "running", "succeeded", "failed", "created"] as const;
const RECOVERABLE = new Set(["queued", "failed", "created"]);
const STOPPABLE = new Set(["queued", "running", "created"]);

/** The coloured pill an execution's status reads as. */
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

/** Recent experiment executions, filtered by status, with re-dispatch and cancel. */
export function ExecutionsCard({
  rows,
  isLoading,
  statusFilter,
  onStatusFilter,
  onRedispatch,
  onCancel,
  isRedispatching,
  isCancelling,
}: {
  rows: ExecutionRow[];
  isLoading: boolean;
  statusFilter: string;
  onStatusFilter: (status: string) => void;
  onRedispatch: (executionId: string) => void;
  onCancel: (executionId: string) => void;
  isRedispatching: boolean;
  isCancelling: boolean;
}) {
  return (
    <Card className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-(--muted)">Executions</h2>
        <div className="flex flex-wrap gap-1">
          {STATUS_FILTERS.map((s) => (
            <Button
              key={s}
              variant="ghost"
              size="sm"
              onClick={() => onStatusFilter(s)}
              className={`h-auto rounded-full px-3 py-1 text-xs font-normal ${
                statusFilter === s
                  ? "bg-(--accent) text-white hover:bg-(--accent) hover:text-white"
                  : "bg-(--sunken) text-(--muted) hover:text-(--ink)"
              }`}
            >
              {s}
            </Button>
          ))}
        </div>
      </div>
      {isLoading && <p className="text-sm text-(--muted)">Loading…</p>}
      {!isLoading && rows.length === 0 && (
        <p className="text-sm text-(--muted)">No executions for this filter.</p>
      )}
      {rows.length > 0 && (
        <div className="overflow-x-auto">
          <Table className="w-full text-left text-sm">
            <TableHeader className="text-xs uppercase text-(--muted)">
              <TableRow>
                <TableHead className="py-1 pr-4">Experiment</TableHead>
                <TableHead className="py-1 pr-4">H</TableHead>
                <TableHead className="py-1 pr-4">Status</TableHead>
                <TableHead className="py-1 pr-4">Error</TableHead>
                <TableHead className="py-1 pr-4" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((e) => (
                <TableRow key={e.execution_id} className="border-t border-(--line) align-top">
                  <TableCell className="py-2 pr-4">
                    <Link
                      href={`/research/experiments/${e.experiment_id}/results`}
                      className="font-medium text-(--accent) hover:underline"
                    >
                      {e.experiment_code}
                    </Link>
                    <div className="font-mono text-xs text-(--muted)">{e.execution_id}</div>
                  </TableCell>
                  <TableCell className="py-2 pr-4">{e.hypothesis}</TableCell>
                  <TableCell className="py-2 pr-4">
                    <StatusBadge status={e.status} />
                  </TableCell>
                  <TableCell className="py-2 pr-4 max-w-xs text-xs text-(--muted)">
                    {e.error_category ? (
                      <span title={e.error_message ?? ""}>{e.error_category}</span>
                    ) : (
                      "—"
                    )}
                  </TableCell>
                  <TableCell className="py-2 pr-4 text-right">
                    <div className="flex justify-end gap-2">
                      {RECOVERABLE.has(e.status) && (
                        <Button
                          variant="secondary"
                          size="sm"
                          disabled={isRedispatching}
                          onClick={() => onRedispatch(e.execution_id)}
                        >
                          Re-dispatch
                        </Button>
                      )}
                      {STOPPABLE.has(e.status) && (
                        <Button variant="destructive"
                          size="sm"
                          disabled={isCancelling}
                          onClick={() => {
                            if (window.confirm(`Cancel execution ${e.execution_id}?`)) {
                              onCancel(e.execution_id);
                            }
                          }}
                        >
                          Cancel
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </Card>
  );
}
