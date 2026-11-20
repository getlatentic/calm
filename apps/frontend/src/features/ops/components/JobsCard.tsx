import { Button } from "@/shared/components/ui/button";
import { Card } from "@/shared/components/ui/card";

import type { JobRow } from "../api";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";

const STATE_FILTERS = ["all", "queued", "running", "failed", "succeeded", "cancelled"] as const;
const UNFINISHED = new Set(["queued", "running"]);

function StateBadge({ state }: { state: string }) {
  const tone =
    state === "succeeded"
      ? "bg-(--sunken) text-(--success-ink)"
      : state === "failed"
        ? "bg-(--danger-tint) text-(--danger-ink)"
        : UNFINISHED.has(state)
          ? "bg-(--accent-soft) text-(--accent-deep)"
          : "bg-(--sunken) text-(--muted)";
  return (
    <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${tone}`}>
      {state}
    </span>
  );
}

/** Background jobs, unfinished first: what each acts on, its runs, and why it last stopped. */
export function JobsCard({
  rows,
  isLoading,
  stateFilter,
  onStateFilter,
  onCancel,
  isCancelling,
}: {
  rows: JobRow[];
  isLoading: boolean;
  stateFilter: string;
  onStateFilter: (state: string) => void;
  onCancel: (jobId: string) => void;
  isCancelling: boolean;
}) {
  return (
    <Card className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-(--muted)">Jobs</h2>
        <div className="flex flex-wrap gap-1">
          {STATE_FILTERS.map((state) => (
            <Button
              key={state}
              variant="ghost"
              size="sm"
              onClick={() => onStateFilter(state)}
              className={`h-auto rounded-full px-3 py-1 text-xs font-normal ${
                stateFilter === state
                  ? "bg-(--accent) text-white hover:bg-(--accent) hover:text-white"
                  : "bg-(--sunken) text-(--muted) hover:text-(--ink)"
              }`}
            >
              {state}
            </Button>
          ))}
        </div>
      </div>
      {isLoading && <p className="text-sm text-(--muted)">Loading…</p>}
      {!isLoading && rows.length === 0 && (
        <p className="text-sm text-(--muted)">No jobs for this filter.</p>
      )}
      {rows.length > 0 && (
        <div className="overflow-x-auto">
          <Table className="w-full text-left text-sm">
            <TableHeader className="text-xs uppercase text-(--muted)">
              <TableRow>
                <TableHead className="py-1 pr-4">Job</TableHead>
                <TableHead className="py-1 pr-4">State</TableHead>
                <TableHead className="py-1 pr-4">Runs</TableHead>
                <TableHead className="py-1 pr-4">Last error</TableHead>
                <TableHead className="py-1 pr-4" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((job) => (
                <TableRow key={job.job_id} className="border-t border-(--line) align-top">
                  <TableCell className="py-2 pr-4">
                    <div className="font-mono text-xs text-(--ink)">{job.kind}</div>
                    <div className="font-mono text-xs text-(--muted)">{job.subject ?? job.job_id}</div>
                  </TableCell>
                  <TableCell className="py-2 pr-4">
                    <StateBadge state={job.state} />
                  </TableCell>
                  <TableCell className="py-2 pr-4">{job.attempts}</TableCell>
                  <TableCell className="py-2 pr-4 max-w-xs text-xs text-(--muted)">
                    {job.last_error ?? "—"}
                  </TableCell>
                  <TableCell className="py-2 pr-4 text-right">
                    {UNFINISHED.has(job.state) && (
                      <Button variant="destructive"
                        size="sm"
                        disabled={isCancelling}
                        onClick={() => {
                          if (window.confirm(`Cancel ${job.kind} ${job.subject ?? job.job_id}?`)) {
                            onCancel(job.job_id);
                          }
                        }}
                      >
                        Cancel
                      </Button>
                    )}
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
