import { useState } from "react";

import { AdminPageHeader } from "@/features/admin/AdminPageHeader";

import { ExperimentRunsTable } from "../components/ExperimentRunsTable";
import { JobsTable } from "../components/JobsTable";
import { QueueSummary } from "../components/QueueSummary";
import { useOpsActions, useOpsExecutions, useOpsHealth, useOpsJobs } from "../hooks/useOps";

const orAll = (filter: string) => (filter === "all" ? null : filter);

/** ``/admin/ops``: whether jobs are being run, the jobs, and the experiment runs. */
export function OpsPage() {
  const health = useOpsHealth();
  const [jobState, setJobState] = useState("all");
  const [jobPage, setJobPage] = useState(1);
  const jobs = useOpsJobs(orAll(jobState), jobPage);
  const [runStatus, setRunStatus] = useState("all");
  const [runPage, setRunPage] = useState(1);
  const runs = useOpsExecutions(orAll(runStatus), runPage);
  const { cancelJob, redispatch, cancel } = useOpsActions();

  return (
    <main className="flex w-full flex-col gap-8">
      <AdminPageHeader title="Operations" lede="The background jobs and the runners taking them. Refreshes every few seconds." />
      {health.isError ? <p className="text-sm text-(--danger-ink)">The operations API did not answer.</p> : null}
      {health.data ? <QueueSummary health={health.data} /> : null}
      <JobsTable
        data={jobs.data}
        isLoading={jobs.isLoading}
        state={jobState}
        onState={(state) => {
          setJobState(state);
          setJobPage(1);
        }}
        page={jobPage}
        onPage={setJobPage}
        onCancel={(jobId) => cancelJob.mutate(jobId)}
        isCancelling={cancelJob.isPending}
      />
      <ExperimentRunsTable
        data={runs.data}
        isLoading={runs.isLoading}
        status={runStatus}
        onStatus={(status) => {
          setRunStatus(status);
          setRunPage(1);
        }}
        page={runPage}
        onPage={setRunPage}
        onRedispatch={(executionId) => redispatch.mutate(executionId)}
        onCancel={(executionId) => cancel.mutate(executionId)}
        isRedispatching={redispatch.isPending}
        isCancelling={cancel.isPending}
      />
    </main>
  );
}
