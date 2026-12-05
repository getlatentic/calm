import type { ColumnDef } from "@tanstack/react-table";

import { Button } from "@/shared/components/ui/button";

import type { JobRow } from "../api";

import { isUnfinished } from "../services/jobStates";
import { StateBadge } from "./StateBadge";

function JobName({ job }: { job: JobRow }) {
  const subject = job.subject ?? job.job_id;
  return (
    <>
      <div className="font-medium text-foreground">{job.kind}</div>
      <div className="text-xs text-muted-foreground">{subject}</div>
    </>
  );
}

function LastError({ job }: { job: JobRow }) {
  const title = job.last_error ?? undefined;
  const text = job.last_error ?? "—";
  return (
    <span className="line-clamp-2 text-xs text-muted-foreground" title={title}>
      {text}
    </span>
  );
}

/** The jobs table's columns; ``onCancel`` stops an unfinished job. */
export function jobColumns({
  onCancel,
  isCancelling,
}: {
  isCancelling: boolean;
  onCancel: (job: JobRow) => void;
}): ColumnDef<JobRow>[] {
  return [
    {
      id: "job",
      header: "Job",
      cell: ({ row: { original: job } }) => <JobName job={job} />,
    },
    { id: "state", header: "State", cell: ({ row }) => <StateBadge state={row.original.state} /> },
    { id: "runs", header: "Runs", cell: ({ row }) => row.original.attempts },
    {
      id: "error",
      header: "Last error",
      meta: { className: "max-w-sm" },
      cell: ({ row: { original: job } }) => <LastError job={job} />,
    },
    {
      id: "actions",
      meta: { className: "text-right" },
      cell: ({ row: { original: job } }) =>
        isUnfinished(job.state) ? (
          <Button disabled={isCancelling} size="sm" variant="destructive" onClick={() => onCancel(job)}>
            Cancel
          </Button>
        ) : null,
    },
  ];
}
