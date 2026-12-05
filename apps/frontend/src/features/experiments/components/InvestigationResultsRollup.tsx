import { Link } from "@/shared/router";

import { InvestigationResultsRollup as Rollup } from "../lib/experiments";
import { resolveRollupView } from "../lib/investigationRollupView";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";
import { TableSkeleton } from "@/shared/components/data-table/TableSkeleton";
import { assertNever } from "@/shared/lib/assertNever";

import { Stack } from "./ExperimentLayout";
import { EmptyNotice } from "./ExperimentText";
import { Stat, TileGrid } from "./StatTile";

const fmt = (value: number | null) => (value === null ? "—" : value.toFixed(2));

const shortExperimentId = (id: string) => id.slice(0, 16);

function ExperimentRows({ rows }: { rows: Rollup["per_experiment"] }) {
  return (
    <div className="overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Experiment</TableHead>
            <TableHead>Packets rated</TableHead>
            <TableHead>Ratings</TableHead>
            <TableHead>Mean</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row.experiment_id}>
              <TableCell>
                <Link
                  className="text-primary hover:underline"
                  href={`/research/experiments/${row.experiment_id}/results`}
                >
                  {shortExperimentId(row.experiment_id)}…
                </Link>
              </TableCell>
              <TableCell className="text-muted-foreground">
                {row.rated_packet_count}/{row.packet_count}
              </TableCell>
              <TableCell className="text-muted-foreground">{row.total_ratings}</TableCell>
              <TableCell className="font-medium text-foreground">{fmt(row.mean_overall)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

function RollupSummary({ rollup }: { rollup: Rollup }) {
  return (
    <Stack gap={4}>
      <TileGrid columns={4}>
        <Stat label="Experiments" value={rollup.experiment_count} />
        <Stat label="Packets rated" value={`${rollup.rated_packet_count}/${rollup.packet_count}`} />
        <Stat label="Ratings" value={`${rollup.total_ratings} · ${rollup.distinct_raters}r`} />
        <Stat label="Mean overall" value={fmt(rollup.mean_overall)} />
      </TileGrid>
      <ExperimentRows rows={rollup.per_experiment} />
    </Stack>
  );
}

/** Rolled-up rater results across an investigation's experiments. */
export function InvestigationResultsRollup({
  rollup,
  isLoading,
}: {
  rollup: Rollup | undefined;
  isLoading: boolean;
}) {
  const view = resolveRollupView(rollup, isLoading);
  switch (view.kind) {
    case "loading":
      return <TableSkeleton label="Loading results" />;
    case "missing":
      return (
        <EmptyNotice>No experiments with results yet — create experiments for the scoped lessons.</EmptyNotice>
      );
    case "ready":
      return <RollupSummary rollup={view.data} />;
    default:
      return assertNever(view);
  }
}
