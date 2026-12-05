import { ArrowDownIcon, ArrowRightIcon, ArrowUpIcon } from "lucide-react";

import { Badge } from "@/shared/components/ui/badge";
import { cn } from "@/shared/lib/utils";

import type { ClassLearner, TestScore } from "../types";

import { BAND_BADGE, BAND_FILL, BAND_LABEL } from "../lib/bands";
import { barHeight, barWidth } from "../lib/barHeight";
import { scoreText } from "../lib/learnerResults";
import { shareOf, type Trend, trendOf } from "../lib/trend";
import { NoRecent, NotTested } from "./LearnerParts";

/** The learner's band from their latest test, or that they have not been tested. */
export function StandingBadge({ learner }: { learner: ClassLearner }) {
  if (!learner.last_test) {
    return <NotTested />;
  }
  const { band } = learner.last_test;
  return <Badge variant={BAND_BADGE[band]}>{BAND_LABEL[band]}</Badge>;
}

/** A score and a bar of how much of the test it is. */
export function ScoreBar({ score }: { score: TestScore }) {
  const share = shareOf(score);
  const fillWidth = share === null ? null : barWidth(share);
  return (
    <span className="inline-flex items-center gap-2 text-foreground">
      <span className="w-12 whitespace-nowrap tabular-nums">{scoreText(score.correct, score.out_of)}</span>
      {fillWidth && (
        <span aria-hidden="true" className="h-1.5 w-14 overflow-hidden rounded-full bg-muted">
          <span className={cn("block h-full", BAND_FILL[score.band])} style={{ width: fillWidth }} />
        </span>
      )}
    </span>
  );
}

const TREND: Record<Trend, { className: string; Icon: typeof ArrowUpIcon; label: string }> = {
  up: { label: "Going up", Icon: ArrowUpIcon, className: "text-primary" },
  down: { label: "Going down", Icon: ArrowDownIcon, className: "text-destructive" },
  level: { label: "Holding level", Icon: ArrowRightIcon, className: "text-muted-foreground" },
};

/** Which way the latest test went, as an arrow with its meaning for screen readers. */
function TrendArrow({ trend }: { trend: Trend }) {
  const { Icon, label, className } = TREND[trend];
  return <Icon aria-label={label} className={cn("size-3.5", className)} role="img" />;
}

/** The newest tests as small bars, oldest first, and which way the latest went. */
export function RecentTrend({ recent }: { recent: TestScore[] }) {
  if (recent.length === 0) {
    return <NoRecent />;
  }
  const trend = trendOf(recent);
  const bars = recent.map((score) => ({ band: score.band, height: barHeight(shareOf(score), 10) }));
  return (
    <span className="inline-flex items-center gap-2">
      <span aria-hidden="true" className="flex h-5 items-end gap-1">
        {bars.map((bar, index) => (
          <span key={index} className="relative block h-full w-1.5 overflow-hidden rounded-sm bg-muted">
            <span
              className={cn("absolute inset-x-0 bottom-0 block", BAND_FILL[bar.band])}
              style={{ height: bar.height }}
            />
          </span>
        ))}
      </span>
      {trend && <TrendArrow trend={trend} />}
    </span>
  );
}
