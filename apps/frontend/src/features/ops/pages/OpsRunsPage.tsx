import { useState } from "react";

import { ExperimentRunsTable } from "../components/ExperimentRunsTable";
import { useOpsActions, useOpsExecutions } from "../hooks/useOps";
import { OpsLayout } from "./OpsLayout";

const orAll = (filter: string) => (filter === "all" ? null : filter);

/** ``/admin/ops/runs``: each run of a research experiment, which the runner carries out as jobs. */
export function OpsRunsPage() {
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(1);
  const runs = useOpsExecutions(orAll(status), page);
  const { redispatch, cancel } = useOpsActions();
  return (
    <OpsLayout lede="Each run generates one experiment's materials; the runner carries it out as jobs.">
      <ExperimentRunsTable
        data={runs.data}
        isLoading={runs.isLoading}
        status={status}
        onStatus={(next) => {
          setStatus(next);
          setPage(1);
        }}
        page={page}
        onPage={setPage}
        onRedispatch={(executionId) => redispatch.mutate(executionId)}
        onCancel={(executionId) => cancel.mutate(executionId)}
        isRedispatching={redispatch.isPending}
        isCancelling={cancel.isPending}
      />
    </OpsLayout>
  );
}
