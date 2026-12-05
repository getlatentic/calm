import { Badge } from "@/shared/components/ui/badge";

import { ExperimentExecution } from "../lib/experiments";
import { resultsSummary } from "../lib/resultsSummary";
import { Chip } from "./Chip";
import { Stack } from "./ExperimentLayout";
import { EmptyNotice, Emphasis } from "./ExperimentText";
import { Stat, TileGrid } from "./StatTile";

function LatestExecution({ execution }: { execution: ExperimentExecution }) {
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
      <Emphasis>Latest execution</Emphasis>
      <Badge variant="outline">{execution.hypothesis}</Badge>
      <Badge variant="default">{execution.status}</Badge>
      <span>attempt {execution.attempt_number}</span>
    </div>
  );
}

function StatusCounts({ counts }: { counts: Record<string, number> }) {
  return (
    <ul className="flex flex-wrap gap-2">
      {Object.entries(counts).map(([status, count]) => (
        <li key={status} className="flex">
          <Chip tone="plain">
            {status}: <Emphasis>{count}</Emphasis>
          </Chip>
        </li>
      ))}
    </ul>
  );
}

/**
 * Outcome summary for the latest execution: generation status distribution +
 * how many condition runs, focal cases and blinded packets it produced.
 */
export function ResearchResultsSummary({
  execution,
}: {
  execution: ExperimentExecution | undefined;
}) {
  if (!execution) {
    return <EmptyNotice>No executions yet — run H1 or H2 to produce results.</EmptyNotice>;
  }

  const summary = resultsSummary(execution);

  return (
    <Stack gap={4}>
      <LatestExecution execution={execution} />
      <TileGrid>
        <Stat label="Condition runs" value={summary.runCount} />
        <Stat label="Focal cases" value={summary.focalCaseCount} />
        <Stat label="Blinded packets" value={summary.packetCount} />
      </TileGrid>
      {summary.hasRuns && <StatusCounts counts={summary.statusCounts} />}
    </Stack>
  );
}
