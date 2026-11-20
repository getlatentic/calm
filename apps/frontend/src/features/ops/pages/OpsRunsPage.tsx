import { useState } from "react";

import { PAGE_SIZE } from "@/shared/api/page";
import { DataTable } from "@/shared/components/data-table/DataTable";
import { DataTablePager } from "@/shared/components/data-table/DataTablePager";
import { tableView } from "@/shared/components/data-table/tableView";

import type { ExecutionRow } from "../api";
import { StateFilter } from "../components/StateFilter";
import { runColumns } from "../components/runColumns";
import { useOpsActions, useOpsRuns } from "../hooks/useOps";
import { RUN_STATES } from "../services/jobStates";
import { OpsLayout } from "./OpsLayout";

/** ``/admin/ops/runs``: each run of a research experiment, which the runner carries out as jobs. */
export function OpsRunsPage() {
  const [status, setStatus] = useState("all");
  const { query, page, setPage } = useOpsRuns(status);
  const { redispatch, cancel } = useOpsActions();
  const cancelRun = (run: ExecutionRow) => {
    if (window.confirm(`Cancel run ${run.execution_id}?`)) cancel.mutate(run.execution_id);
  };
  const view = tableView(
    { isLoading: query.isLoading, isError: query.isError, rows: query.data?.items },
    { empty: "No runs in this state." },
  );
  return (
    <OpsLayout
      lede="Each run generates one experiment's materials; the runner carries it out as jobs."
      toolbar={<StateFilter label="Run status" states={RUN_STATES} value={status} onChange={setStatus} />}
    >
      <DataTable
        label="Experiment runs"
        columns={runColumns({
          onRedispatch: (run) => redispatch.mutate(run.execution_id),
          onCancel: cancelRun,
          isBusy: redispatch.isPending || cancel.isPending,
        })}
        view={view}
        getRowId={(run) => run.execution_id}
      />
      <DataTablePager page={page} pageSize={PAGE_SIZE} total={query.data?.total ?? 0} onPage={setPage} />
    </OpsLayout>
  );
}
