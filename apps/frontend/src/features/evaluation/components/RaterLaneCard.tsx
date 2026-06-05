"use client";

import Link from "next/link";

import { Card } from "@/shared/components/ui/Card";

import { LaneProgress } from "../services/laneProgress";

type RaterLaneCardProps = {
  eyebrow: string;
  title: string;
  blurb: string;
  href: string;
  progress: LaneProgress;
};

/** Renders the lane's review status: a progress bar, or a done / empty state. */
function LaneStatus({ progress }: { progress: LaneProgress }) {
  if (progress.empty) {
    return <p className="text-sm text-[color:var(--muted)]">Nothing assigned yet.</p>;
  }

  if (progress.allDone) {
    return (
      <p className="text-sm font-medium text-[color:var(--ink)]">
        All caught up ✓ · {progress.done} reviewed
      </p>
    );
  }

  return (
    <div className="space-y-2">
      <p className="text-sm text-[color:var(--muted)]">
        <span className="font-semibold text-[color:var(--ink)]">
          {progress.done} of {progress.total}
        </span>{" "}
        reviewed · {progress.remaining} left
      </p>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[color:var(--line)]">
        <div
          className="h-full bg-[color:var(--accent)]"
          style={{ width: `${progress.pct}%` }}
        />
      </div>
    </div>
  );
}

/**
 * One rating-lane entry on the rater home: title + blurb + review progress.
 * Dimmed when the lane has no assigned work; otherwise links to the lane queue.
 */
export function RaterLaneCard({ eyebrow, title, blurb, href, progress }: RaterLaneCardProps) {
  return (
    <Link href={href}>
      <Card
        variant="glass"
        padding="lg"
        className={`h-full space-y-3 transition hover:border-[color:var(--accent)] ${
          progress.empty ? "opacity-60" : ""
        }`}
      >
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--muted)]">
          {eyebrow}
        </p>
        <h2 className="text-xl font-semibold text-[color:var(--ink)]">{title}</h2>
        <LaneStatus progress={progress} />
        <p className="text-sm text-[color:var(--muted)]">{blurb}</p>
      </Card>
    </Link>
  );
}
