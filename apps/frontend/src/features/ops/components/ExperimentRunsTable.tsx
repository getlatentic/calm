import { Button } from "@/shared/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";
import { TablePager } from "@/shared/components/ui/table-pager";
import { Link } from "@/shared/router";
import { LINK } from "@/shared/components/ui/link-style";

import { PAGE_SIZE, type ExecutionRow, type Page } from "../api";
import { StateBadge } from "./StateBadge";
import { StateFilter } from "./StateFilter";

const STATES = ["all", "queued", "running", "succeeded", "failed", "created"] as const;
const RECOVERABLE = new Set(["queued", "failed", "created"]);
const STOPPABLE = new Set(["queued", "running", "created"]);

/** Experiment runs, a page at a time, newest first, with re-dispatch and cancel. */
export function ExperimentRunsTable({
  data,
  isLoading,
  status,
  onStatus,
  page,
  onPage,
  onRedispatch,
  onCancel,
  isRedispatching,
  isCancelling,
}: {
  data: Page<ExecutionRow> | undefined;
  isLoading: boolean;
  status: string;
  onStatus: (status: string) => void;
  page: number;
  onPage: (page: number) => void;
  onRedispatch: (executionId: string) => void;
  onCancel: (executionId: string) => void;
  isRedispatching: boolean;
  isCancelling: boolean;
}) {
  const rows = data?.items ?? [];
  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold text-(--ink)">Experiment runs</h2>
        <StateFilter label="Run status" states={STATES} value={status} onChange={onStatus} />
      </div>
      {isLoading ? <p className="text-sm text-(--ink-2)">Loading runs…</p> : null}
      {!isLoading && rows.length === 0 ? <p className="text-sm text-(--ink-2)">No runs in this state.</p> : null}
      {rows.length > 0 ? (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Experiment</TableHead>
              <TableHead>Hypothesis</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Error</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((run) => (
              <TableRow key={run.execution_id}>
                <TableCell>
                  <Link href={`/research/experiments/${run.experiment_id}/results`} className={`font-medium ${LINK}`}>
                    {run.experiment_code}
                  </Link>
                  <div className="text-xs text-(--ink-2)">{run.execution_id}</div>
                </TableCell>
                <TableCell>{run.hypothesis}</TableCell>
                <TableCell>
                  <StateBadge state={run.status} />
                </TableCell>
                <TableCell className="max-w-sm text-xs text-(--ink-2)">
                  <span title={run.error_message ?? undefined}>{run.error_category ?? "—"}</span>
                </TableCell>
                <TableCell>
                  <div className="flex justify-end gap-2">
                    {RECOVERABLE.has(run.status) ? (
                      <Button variant="outline" size="sm" disabled={isRedispatching} onClick={() => onRedispatch(run.execution_id)}>
                        Re-dispatch
                      </Button>
                    ) : null}
                    {STOPPABLE.has(run.status) ? (
                      <Button
                        variant="destructive"
                        size="sm"
                        disabled={isCancelling}
                        onClick={() => {
                          if (window.confirm(`Cancel run ${run.execution_id}?`)) onCancel(run.execution_id);
                        }}
                      >
                        Cancel
                      </Button>
                    ) : null}
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      ) : null}
      <TablePager page={page} pageSize={PAGE_SIZE} total={data?.total ?? 0} onPage={onPage} />
    </section>
  );
}
