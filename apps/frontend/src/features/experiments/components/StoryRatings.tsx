import type { ReactNode } from "react";

import { ExperimentRatingsSummary } from "../lib/experiments";
import { orDash } from "../lib/statisticsFormat";
import { Stack } from "./ExperimentLayout";
import { Emphasis, Note, SmallNote } from "./ExperimentText";

function ExpertMeans({ ratings }: { ratings: ExperimentRatingsSummary }) {
  return (
    <div className="flex flex-wrap gap-4 text-sm">
      <span>
        Expert mean: <Emphasis>{orDash(ratings.mean_overall)}</Emphasis>
      </span>
      {Object.entries(ratings.by_hypothesis).map(([hyp, summary]) => (
        <span key={hyp} className="text-muted-foreground">
          {hyp}: {orDash(summary.mean_overall)} ({summary.rating_count})
        </span>
      ))}
    </div>
  );
}

function ExpertHeadline({ ratings }: { ratings: ExperimentRatingsSummary }) {
  if (ratings.total_ratings > 0) {
    return <ExpertMeans ratings={ratings} />;
  }
  return <Note>Not yet evaluated by expert raters.</Note>;
}

function SyntheticFootnote({ children }: { children: ReactNode }) {
  return <SmallNote italic>{children}</SmallNote>;
}

/**
 * The Story's ratings step: the *expert* (reported) mean and per-hypothesis breakdown,
 * with synthetic dry-run scores shown only as a small labelled proxy footnote — never
 * folded into the headline number.
 */
export function StoryRatings({ ratings }: { ratings: ExperimentRatingsSummary | undefined }) {
  if (!ratings) {
    return <Note italic>No ratings yet.</Note>;
  }
  return (
    <Stack gap={2}>
      <ExpertHeadline ratings={ratings} />
      {ratings.synthetic && (
        <SyntheticFootnote>
          ⟳ synthetic proxy: {orDash(ratings.synthetic.mean_overall)} (N=
          {ratings.synthetic.rating_count}) — a dry run, excluded from reported results.
        </SyntheticFootnote>
      )}
    </Stack>
  );
}
