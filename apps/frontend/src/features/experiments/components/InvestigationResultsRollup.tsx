import { Link } from "@/shared/router";

import { InvestigationResultsRollup as Rollup } from "../lib/experiments";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";
import { TableSkeleton } from "@/shared/components/data-table/TableSkeleton";

const fmt = (value: number | null) => (value === null ? "—" : value.toFixed(2));

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-2xl border border-(--line) bg-white p-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-(--muted)">{label}</p>
      <p className="mt-1 text-2xl font-semibold text-(--ink)">{value}</p>
    </div>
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
  if (isLoading) {
    return <TableSkeleton label="Loading results" />;
  }
  if (!rollup || rollup.experiment_count === 0) {
    return (
      <p className="rounded-2xl border border-dashed border-(--line) bg-(--surface) p-6 text-center text-sm text-(--muted)">
        No experiments with results yet — create experiments for the scoped lessons.
      </p>
    );
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-4">
        <Stat label="Experiments" value={rollup.experiment_count} />
        <Stat label="Packets rated" value={`${rollup.rated_packet_count}/${rollup.packet_count}`} />
        <Stat label="Ratings" value={`${rollup.total_ratings} · ${rollup.distinct_raters}r`} />
        <Stat label="Mean overall" value={fmt(rollup.mean_overall)} />
      </div>

      <div className="overflow-x-auto">
        <Table className="w-full border-separate border-spacing-y-2 text-left text-sm">
          <TableHeader className="text-(--muted)">
            <TableRow>
              <TableHead className="px-3">Experiment</TableHead>
              <TableHead className="px-3">Packets rated</TableHead>
              <TableHead className="px-3">Ratings</TableHead>
              <TableHead className="px-3">Mean</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rollup.per_experiment.map((row) => (
              <TableRow key={row.experiment_id} className="rounded-2xl bg-(--surface)">
                <TableCell className="px-3 py-2">
                  <Link
                    className="text-(--accent-deep) hover:underline"
                    href={`/research/experiments/${row.experiment_id}/results`}
                  >
                    {row.experiment_id.slice(0, 16)}…
                  </Link>
                </TableCell>
                <TableCell className="px-3 py-2 text-(--muted)">
                  {row.rated_packet_count}/{row.packet_count}
                </TableCell>
                <TableCell className="px-3 py-2 text-(--muted)">{row.total_ratings}</TableCell>
                <TableCell className="px-3 py-2 font-semibold text-(--ink)">{fmt(row.mean_overall)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
