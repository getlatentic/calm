import type { ColumnDef } from "@tanstack/react-table";

import { Button } from "@/shared/components/ui/button";
import { LINK } from "@/shared/components/ui/link-style";
import { Link } from "@/shared/router";

import type { ExecutionRow } from "../api";
import { canCancelRun, canRedispatchRun } from "../services/jobStates";
import { StateBadge } from "./StateBadge";

/** The experiment runs table's columns; a run can be re-dispatched or cancelled by its status. */
export function runColumns(actions: {
  onRedispatch: (run: ExecutionRow) => void;
  onCancel: (run: ExecutionRow) => void;
  isBusy: boolean;
}): ColumnDef<ExecutionRow>[] {
  return [
    {
      id: "experiment",
      header: "Experiment",
      cell: ({ row: { original: run } }) => (
        <>
          <Link href={`/research/experiments/${run.experiment_id}/results`} className={`font-medium ${LINK}`}>
            {run.experiment_code}
          </Link>
          <div className="text-xs text-muted-foreground">{run.execution_id}</div>
        </>
      ),
    },
    { id: "hypothesis", header: "Hypothesis", cell: ({ row }) => row.original.hypothesis },
    { id: "status", header: "Status", cell: ({ row }) => <StateBadge state={row.original.status} /> },
    {
      id: "error",
      header: "Error",
      meta: { className: "max-w-sm" },
      cell: ({ row: { original: run } }) => (
        <span className="text-xs text-muted-foreground" title={run.error_message ?? undefined}>{run.error_category ?? "—"}</span>
      ),
    },
    {
      id: "actions",
      meta: { className: "text-right" },
      cell: ({ row: { original: run } }) => (
        <div className="flex justify-end gap-2">
          {canRedispatchRun(run.status) ? (
            <Button variant="outline" size="sm" disabled={actions.isBusy} onClick={() => actions.onRedispatch(run)}>
              Re-dispatch
            </Button>
          ) : null}
          {canCancelRun(run.status) ? (
            <Button variant="destructive" size="sm" disabled={actions.isBusy} onClick={() => actions.onCancel(run)}>
              Cancel
            </Button>
          ) : null}
        </div>
      ),
    },
  ];
}
