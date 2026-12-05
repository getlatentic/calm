import { useState } from "react";

import { PAGE_SIZE } from "@/shared/api/page";
import { ConfirmDialog } from "@/shared/components/ConfirmDialog";
import { DataTable } from "@/shared/components/data-table/DataTable";
import { DataTablePager } from "@/shared/components/data-table/DataTablePager";
import { tableView } from "@/shared/components/data-table/tableView";
import { useConfirmation } from "@/shared/hooks/useConfirmation";

import type { JobRow } from "../api";

import { jobColumns } from "../components/jobColumns";
import { StateFilter } from "../components/StateFilter";
import { useOpsActions, useOpsJobs } from "../hooks/useOps";
import { JOB_STATES } from "../services/jobStates";
import { OpsLayout } from "./OpsLayout";

const cancelQuestion = (job: JobRow) => `Cancel ${job.kind} ${job.subject ?? job.job_id}?`;

/** ``/admin/ops/jobs``: every piece of background work, such as writing a note or a pack. */
export function OpsJobsPage() {
  const [state, setState] = useState("all");
  const { query, page, setPage } = useOpsJobs(state);
  const { cancelJob } = useOpsActions();
  const cancellation = useConfirmation<JobRow>((job) => cancelJob.mutate(job.job_id));
  const question = cancellation.item ? cancelQuestion(cancellation.item) : null;
  const view = tableView(
    { isLoading: query.isLoading, isError: query.isError, rows: query.data?.items },
    { empty: "No jobs in this state." },
  );
  const total = query.data?.total ?? 0;
  return (
    <OpsLayout
      lede="Each job is one piece of background work, such as writing a lesson note or a learner's pack."
      toolbar={<StateFilter label="Job state" states={JOB_STATES} value={state} onChange={setState} />}
    >
      <DataTable
        columns={jobColumns({ onCancel: cancellation.ask, isCancelling: cancelJob.isPending })}
        getRowId={(job) => job.job_id}
        label="Jobs"
        view={view}
      />
      <DataTablePager page={page} pageSize={PAGE_SIZE} total={total} onPage={setPage} />
      <ConfirmDialog question={question} onConfirm={cancellation.confirm} onDismiss={cancellation.dismiss} />
    </OpsLayout>
  );
}
