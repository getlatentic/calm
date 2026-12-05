import { TableSkeleton } from "@/shared/components/data-table/TableSkeleton";
import { assertNever } from "@/shared/lib/assertNever";

import { ExperimentRatingsSummary } from "../lib/experiments";
import { resolveLoaded } from "../lib/loadedView";
import { Stack } from "./ExperimentLayout";
import { Note, SmallNote } from "./ExperimentText";
import { Stat, StatTile, StatValue, TileGrid } from "./StatTile";

const fmt = (value: null | number) => (value === null ? "—" : value.toFixed(2));

function PacketProgress({ rated, total }: { rated: number; total: number }) {
  const percent = total > 0 ? Math.round((rated / total) * 100) : 0;
  return (
    <div className="flex items-center gap-3">
      <div className="h-2 flex-1 overflow-hidden rounded-none bg-border/40">
        <div className="h-full rounded-none bg-primary" style={{ width: `${percent}%` }} />
      </div>
      <span className="text-xs font-medium text-muted-foreground">
        {rated}/{total} packets rated
      </span>
    </div>
  );
}

function HypothesisMeans({ byHypothesis }: { byHypothesis: ExperimentRatingsSummary["by_hypothesis"] }) {
  return (
    <ul className="mt-1 space-y-0.5 text-sm text-foreground">
      {Object.entries(byHypothesis).map(([hyp, summary]) => (
        <li key={hyp}>
          {hyp}: {fmt(summary.mean_overall)}{" "}
          <span className="text-xs text-muted-foreground">({summary.rating_count} ratings)</span>
        </li>
      ))}
    </ul>
  );
}

function RatingsSummary({ ratings }: { ratings: ExperimentRatingsSummary }) {
  return (
    <Stack gap={4}>
      <PacketProgress rated={ratings.rated_packet_count} total={ratings.packet_count} />
      <TileGrid>
        <StatTile label="Ratings">
          <StatValue>{ratings.total_ratings}</StatValue>
          <SmallNote>{ratings.distinct_raters} rater(s)</SmallNote>
        </StatTile>
        <Stat label="Mean overall" value={fmt(ratings.mean_overall)} />
        <StatTile label="By hypothesis">
          <HypothesisMeans byHypothesis={ratings.by_hypothesis} />
        </StatTile>
      </TileGrid>
    </Stack>
  );
}

/**
 * Rater-rating progress for a study: how many packets have been rated, by how many
 * raters, and the mean overall scores (overall + per hypothesis) — the results that
 * trickle in as raters work through the blinded queue.
 */
export function ResearchRatingsProgress({
  ratings,
  isLoading,
}: {
  isLoading: boolean;
  ratings: ExperimentRatingsSummary | undefined;
}) {
  const view = resolveLoaded(isLoading, ratings);
  switch (view.kind) {
    case "loading":
      return <TableSkeleton label="Loading ratings" />;
    case "missing":
      return <Note>No ratings available.</Note>;
    case "ready":
      return <RatingsSummary ratings={view.data} />;
    default:
      return assertNever(view);
  }
}
