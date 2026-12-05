import { Button } from "@/shared/components/ui/button";

import { H1LockedRow } from "./h1Rating";

type H1LockedRatingProps = {
  openNext: (() => void) | null;
  rows: H1LockedRow[];
};

function LockedBanner() {
  return (
    <div className="rounded-none border border-border bg-accent px-4 py-3">
      <p className="text-sm font-semibold text-primary">Score locked ✓</p>
      <p className="mt-1 text-sm leading-6 text-foreground">
        You have scored this candidate. Scores lock on submission so each candidate is rated independently — continue to
        the next one.
      </p>
    </div>
  );
}

function LockedScoreRow({ row }: { row: H1LockedRow }) {
  const score = row.score ?? "—";
  return (
    <div className="flex items-center justify-between gap-3 rounded-none border border-border bg-white px-3 py-2">
      <dt className="text-sm text-foreground">{row.label}</dt>
      <dd className="text-sm font-semibold text-primary">{score} / 5</dd>
    </div>
  );
}

function LockedScores({ rows }: { rows: H1LockedRow[] }) {
  return (
    <dl className="space-y-2">
      {rows.map((row) => (
        <LockedScoreRow key={row.criterionId} row={row} />
      ))}
    </dl>
  );
}

/** The record of a submitted H1 rating: scores are locked once saved. */
export function H1LockedRating({ rows, openNext }: H1LockedRatingProps) {
  return (
    <section className="min-h-0 flex-1 space-y-3 p-4 min-[1200px]:overflow-y-auto">
      <LockedBanner />
      <LockedScores rows={rows} />
      {openNext && (
        <Button size="sm" type="button" onClick={openNext}>
          Open next revision note
        </Button>
      )}
    </section>
  );
}
