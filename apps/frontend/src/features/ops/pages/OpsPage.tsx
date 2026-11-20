import { TableSkeleton } from "@/shared/components/data-table/TableSkeleton";

import { QueueSummary } from "../components/QueueSummary";
import { useOpsHealth } from "../hooks/useOps";
import { OpsLayout } from "./OpsLayout";

/** ``/admin/ops``: whether background work is being run, and the runners running it. */
export function OpsPage() {
  const health = useOpsHealth();
  return (
    <OpsLayout lede="Whether background work is being run, and by which runners. Refreshes every few seconds.">
      {health.isError ? <p className="text-sm text-(--danger-ink)">The operations API did not answer.</p> : null}
      {health.data ? <QueueSummary health={health.data} /> : null}
      {health.isLoading ? <TableSkeleton label="Loading the queue" headers={["Runner", "Running", "Started"]} rows={2} /> : null}
    </OpsLayout>
  );
}
