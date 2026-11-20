import { Button } from "@/shared/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";
import { TablePager } from "@/shared/components/ui/table-pager";

import { PAGE_SIZE, type JobRow, type Page } from "../api";
import { StateBadge } from "./StateBadge";
import { StateFilter } from "./StateFilter";

const STATES = ["all", "queued", "running", "failed", "succeeded", "cancelled"] as const;
const UNFINISHED = new Set(["queued", "running"]);

/** Background jobs, a page at a time, unfinished first: what each acts on, its runs, why it stopped. */
export function JobsTable({
  data,
  isLoading,
  state,
  onState,
  page,
  onPage,
  onCancel,
  isCancelling,
}: {
  data: Page<JobRow> | undefined;
  isLoading: boolean;
  state: string;
  onState: (state: string) => void;
  page: number;
  onPage: (page: number) => void;
  onCancel: (jobId: string) => void;
  isCancelling: boolean;
}) {
  const rows = data?.items ?? [];
  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold text-(--ink)">Jobs</h2>
        <StateFilter label="Job state" states={STATES} value={state} onChange={onState} />
      </div>
      {isLoading ? <p className="text-sm text-(--ink-2)">Loading jobs…</p> : null}
      {!isLoading && rows.length === 0 ? <p className="text-sm text-(--ink-2)">No jobs in this state.</p> : null}
      {rows.length > 0 ? (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Job</TableHead>
              <TableHead>State</TableHead>
              <TableHead>Runs</TableHead>
              <TableHead>Last error</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((job) => (
              <TableRow key={job.job_id}>
                <TableCell>
                  <div className="font-medium text-(--ink)">{job.kind}</div>
                  <div className="text-xs text-(--ink-2)">{job.subject ?? job.job_id}</div>
                </TableCell>
                <TableCell>
                  <StateBadge state={job.state} />
                </TableCell>
                <TableCell>{job.attempts}</TableCell>
                <TableCell className="max-w-sm text-xs text-(--ink-2)">
                  <span className="line-clamp-2" title={job.last_error ?? undefined}>
                    {job.last_error ?? "—"}
                  </span>
                </TableCell>
                <TableCell className="text-right">
                  {UNFINISHED.has(job.state) ? (
                    <Button
                      variant="destructive"
                      size="sm"
                      disabled={isCancelling}
                      onClick={() => {
                        if (window.confirm(`Cancel ${job.kind} ${job.subject ?? job.job_id}?`)) onCancel(job.job_id);
                      }}
                    >
                      Cancel
                    </Button>
                  ) : null}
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
