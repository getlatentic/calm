import { useState } from "react";

import { PAGE_SIZE } from "@/shared/api/page";
import { DataTable } from "@/shared/components/data-table/DataTable";
import { DataTablePager } from "@/shared/components/data-table/DataTablePager";
import { tableView } from "@/shared/components/data-table/tableView";

import type { JobRow } from "../api";
import { StateFilter } from "../components/StateFilter";
import { jobColumns } from "../components/jobColumns";
import { useOpsActions, useOpsJobs } from "../hooks/useOps";
import { JOB_STATES } from "../services/jobStates";
import { OpsLayout } from "./OpsLayout";

/** ``/admin/ops/jobs``: every piece of background work, such as writing a note or a pack. */
export function OpsJobsPage() {
  const [state, setState] = useState("all");
  const { query, page, setPage } = useOpsJobs(state);
  const { cancelJob } = useOpsActions();
  const cancel = (job: JobRow) => {
    if (window.confirm(`Cancel ${job.kind} ${job.subject ?? job.job_id}?`)) cancelJob.mutate(job.job_id);
  };
  const view = tableView(
    { isLoading: query.isLoading, isError: query.isError, rows: query.data?.items },
    { empty: "No jobs in this state." },
  );
  return (
    <OpsLayout
      lede="Each job is one piece of background work, such as writing a lesson note or a learner's pack."
      toolbar={<StateFilter label="Job state" states={JOB_STATES} value={state} onChange={setState} />}
    >
      <DataTable
        label="Jobs"
        columns={jobColumns({ onCancel: cancel, isCancelling: cancelJob.isPending })}
        view={view}
        getRowId={(job) => job.job_id}
      />
      <DataTablePager page={page} pageSize={PAGE_SIZE} total={query.data?.total ?? 0} onPage={setPage} />
    </OpsLayout>
  );
}
