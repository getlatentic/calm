import type { ColumnDef } from "@tanstack/react-table";

import { Button } from "@/shared/components/ui/button";
import { LINK } from "@/shared/components/ui/link-style";
import { Link } from "@/shared/router";

import type { ExecutionRow } from "../api";

import { canCancelRun, canRedispatchRun } from "../services/jobStates";
import { StateBadge } from "./StateBadge";

type RunActionHandlers = {
  isBusy: boolean;
  onCancel: (run: ExecutionRow) => void;
  onRedispatch: (run: ExecutionRow) => void;
};

function RunError({ run }: { run: ExecutionRow }) {
  const title = run.error_message ?? undefined;
  const category = run.error_category ?? "—";
  return (
    <span className="text-xs text-muted-foreground" title={title}>
      {category}
    </span>
  );
}

function RunActions({ run, actions }: { actions: RunActionHandlers; run: ExecutionRow }) {
  const canRedispatch = canRedispatchRun(run.status);
  const canCancel = canCancelRun(run.status);
  return (
    <div className="flex justify-end gap-2">
      {canRedispatch && (
        <Button disabled={actions.isBusy} size="sm" variant="outline" onClick={() => actions.onRedispatch(run)}>
          Re-dispatch
        </Button>
      )}
      {canCancel && (
        <Button disabled={actions.isBusy} size="sm" variant="destructive" onClick={() => actions.onCancel(run)}>
          Cancel
        </Button>
      )}
    </div>
  );
}

/** The experiment runs table's columns; a run can be re-dispatched or cancelled by its status. */
export function runColumns(actions: RunActionHandlers): ColumnDef<ExecutionRow>[] {
  return [
    {
      id: "experiment",
      header: "Experiment",
      cell: ({ row: { original: run } }) => (
        <>
          <Link className={`font-medium ${LINK}`} href={`/research/experiments/${run.experiment_id}/results`}>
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
      cell: ({ row: { original: run } }) => <RunError run={run} />,
    },
    {
      id: "actions",
      meta: { className: "text-right" },
      cell: ({ row: { original: run } }) => <RunActions actions={actions} run={run} />,
    },
  ];
}
