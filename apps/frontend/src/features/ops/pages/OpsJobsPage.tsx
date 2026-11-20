import { useState } from "react";

import { JobsTable } from "../components/JobsTable";
import { useOpsActions, useOpsJobs } from "../hooks/useOps";
import { OpsLayout } from "./OpsLayout";

const orAll = (filter: string) => (filter === "all" ? null : filter);

/** ``/admin/ops/jobs``: every piece of background work, such as writing a note or a pack. */
export function OpsJobsPage() {
  const [state, setState] = useState("all");
  const [page, setPage] = useState(1);
  const jobs = useOpsJobs(orAll(state), page);
  const { cancelJob } = useOpsActions();
  return (
    <OpsLayout lede="Each job is one piece of background work, such as writing a lesson note or a learner's pack.">
      <JobsTable
        data={jobs.data}
        isLoading={jobs.isLoading}
        state={state}
        onState={(next) => {
          setState(next);
          setPage(1);
        }}
        page={page}
        onPage={setPage}
        onCancel={(jobId) => cancelJob.mutate(jobId)}
        isCancelling={cancelJob.isPending}
      />
    </OpsLayout>
  );
}
