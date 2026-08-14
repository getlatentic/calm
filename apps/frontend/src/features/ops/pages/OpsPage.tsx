import { useState } from "react";

import { ExecutionsCard } from "../components/ExecutionsCard";
import { InFlightTasksCard } from "../components/InFlightTasksCard";
import { LaunchRelayCard } from "../components/LaunchRelayCard";
import { WorkersAndQueuesCard } from "../components/WorkersAndQueuesCard";
import { useOpsActions, useOpsExecutions, useOpsHealth, useOpsTasks } from "../hooks/useOps";

/** Composition root for the operations panel: dispatch health, in-flight work, recovery. */
export function OpsPage() {
  const health = useOpsHealth();
  const tasks = useOpsTasks();
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const executions = useOpsExecutions(statusFilter === "all" ? null : statusFilter);
  const { revokeTask, redispatch, cancel } = useOpsActions();

  return (
    <main className="flex w-full flex-col gap-4 py-4">
      <header className="max-w-3xl space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight text-(--ink)">Operations</h1>
        <p className="text-sm text-(--muted)">
          Dispatch, worker &amp; queue health, in-flight tasks, and experiment-execution
          recovery. Auto-refreshes every few seconds.
        </p>
      </header>

      {health.data && (
        <LaunchRelayCard relay={health.data.launch_relay} fetchedAt={health.dataUpdatedAt} />
      )}

      <WorkersAndQueuesCard
        health={health.data}
        isLoading={health.isLoading}
        isError={health.isError}
      />

      <InFlightTasksCard
        tasks={tasks.data ?? []}
        onRevoke={(taskId) => revokeTask.mutate(taskId)}
        isRevoking={revokeTask.isPending}
      />

      <ExecutionsCard
        rows={executions.data ?? []}
        isLoading={executions.isLoading}
        statusFilter={statusFilter}
        onStatusFilter={setStatusFilter}
        onRedispatch={(executionId) => redispatch.mutate(executionId)}
        onCancel={(executionId) => cancel.mutate(executionId)}
        isRedispatching={redispatch.isPending}
        isCancelling={cancel.isPending}
      />
    </main>
  );
}
