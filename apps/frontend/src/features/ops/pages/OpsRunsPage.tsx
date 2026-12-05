import { useState } from "react";

import { PAGE_SIZE } from "@/shared/api/page";
import { ConfirmDialog } from "@/shared/components/ConfirmDialog";
import { DataTable } from "@/shared/components/data-table/DataTable";
import { DataTablePager } from "@/shared/components/data-table/DataTablePager";
import { tableView } from "@/shared/components/data-table/tableView";
import { useConfirmation } from "@/shared/hooks/useConfirmation";

import type { ExecutionRow } from "../api";

import { runColumns } from "../components/runColumns";
import { StateFilter } from "../components/StateFilter";
import { useOpsActions, useOpsRuns } from "../hooks/useOps";
import { RUN_STATES } from "../services/jobStates";
import { OpsLayout } from "./OpsLayout";

/** ``/admin/ops/runs``: each run of a research experiment, which the runner carries out as jobs. */
export function OpsRunsPage() {
  const [status, setStatus] = useState("all");
  const { query, page, setPage } = useOpsRuns(status);
  const { redispatch, cancel } = useOpsActions();
  const cancellation = useConfirmation<ExecutionRow>((run) => cancel.mutate(run.execution_id));
  const question = cancellation.item ? `Cancel run ${cancellation.item.execution_id}?` : null;
  const view = tableView(
    { isLoading: query.isLoading, isError: query.isError, rows: query.data?.items },
    { empty: "No runs in this state." },
  );
  const total = query.data?.total ?? 0;
  const isBusy = redispatch.isPending || cancel.isPending;
  return (
    <OpsLayout
      lede="Each run generates one experiment's materials; the runner carries it out as jobs."
      toolbar={<StateFilter label="Run status" states={RUN_STATES} value={status} onChange={setStatus} />}
    >
      <DataTable
        columns={runColumns({
          onRedispatch: (run) => redispatch.mutate(run.execution_id),
          onCancel: cancellation.ask,
          isBusy,
        })}
        getRowId={(run) => run.execution_id}
        label="Experiment runs"
        view={view}
      />
      <DataTablePager page={page} pageSize={PAGE_SIZE} total={total} onPage={setPage} />
      <ConfirmDialog question={question} onConfirm={cancellation.confirm} onDismiss={cancellation.dismiss} />
    </OpsLayout>
  );
}
