import type { ReactNode } from "react";

import { TableSkeleton } from "@/shared/components/data-table/TableSkeleton";
import { Card, CardContent } from "@/shared/components/ui/card";
import { assertNever } from "@/shared/lib/assertNever";
import { cn } from "@/shared/lib/utils";

import {
  ExperimentStatistics as ExperimentStatisticsData,
  GroupStat,
  StatContrast,
} from "../lib/experiments";
import { resolveLoaded } from "../lib/loadedView";
import { conditionStat, fmt, spreadSuffix } from "../lib/statisticsFormat";
import { Emphasis, SmallNote } from "./ExperimentText";

function StatsCard({
  title,
  wide,
  children,
}: {
  children: ReactNode;
  title: string;
  wide?: boolean;
}) {
  return (
    <Card className={cn("[--card-spacing:--spacing(4)]", wide && "md:col-span-2")}>
      <CardContent>
        <h3 className="text-sm font-semibold text-foreground">{title}</h3>
        {children}
      </CardContent>
    </Card>
  );
}

function StatsGrid({ children }: { children: ReactNode }) {
  return <div className="grid gap-4 md:grid-cols-2">{children}</div>;
}

function StatsCaption({ children }: { children: ReactNode }) {
  return <p className="mt-0.5 text-xs text-muted-foreground">{children}</p>;
}

function StatsSummary({ children }: { children: ReactNode }) {
  return <p className="mt-1 text-sm text-muted-foreground">{children}</p>;
}

function ConditionList({ children }: { children: ReactNode }) {
  return <ul className="mt-2 divide-y divide-border">{children}</ul>;
}

function ConditionRow({ code, stat }: { code: string; stat: GroupStat }) {
  return (
    <li className="flex items-center justify-between gap-2 py-1 text-sm">
      <span className="font-medium text-foreground">{code}</span>
      <span className="text-muted-foreground">
        mean <Emphasis>{fmt(stat.mean)}</Emphasis>
        {spreadSuffix(stat)} · n={stat.n}
      </span>
    </li>
  );
}

function ContrastFooter({ children }: { children: ReactNode }) {
  return <div className="mt-2 space-y-1 border-t border-border pt-2">{children}</div>;
}

function ContrastLine({ label, contrast }: { contrast: null | StatContrast; label: string; }) {
  if (!contrast) {
    return <SmallNote italic>{label}: not enough data.</SmallNote>;
  }
  return (
    <SmallNote>
      {label}: Δ <Emphasis>{fmt(contrast.mean_diff)}</Emphasis> · p{" "}
      {fmt(contrast.mann_whitney_p)} · Cliff&apos;s δ {fmt(contrast.cliffs_delta)} · d{" "}
      {fmt(contrast.cohens_d)}
    </SmallNote>
  );
}

function PairedLine({ paired }: { paired: ExperimentStatisticsData["h2"]["paired_p0_p1"] }) {
  if (paired.n_pairs === 0) {
    return <SmallNote italic>P1 vs P0 (paired): no ratings yet that scored both packs.</SmallNote>;
  }
  return (
    <SmallNote>
      P1 vs P0 (paired): Δ <Emphasis>{fmt(paired.mean_diff)}</Emphasis> ·
      Wilcoxon p {fmt(paired.wilcoxon_p)} · Cliff&apos;s δ{" "}
      {fmt(paired.cliffs_delta)} · {paired.n_pairs} paired ratings
    </SmallNote>
  );
}

function ReliabilityNotes({ notes }: { notes: string[] }) {
  if (notes.length === 0) return null;
  return (
    <ul className="mt-2 space-y-0.5">
      {notes.map((note) => (
        <li key={note} className="text-xs italic text-muted-foreground">
          • {note}
        </li>
      ))}
    </ul>
  );
}

function StatisticsGrid({ statistics }: { statistics: ExperimentStatisticsData }) {
  const { h1, h2, inter_rater: interRater, notes } = statistics;

  return (
    <StatsGrid>
      <StatsCard title="H1 · Curriculum grounding (C0→C3)">
        <ConditionList>
          {Object.keys(h1.conditions).map((code) => (
            <ConditionRow key={code} code={code} stat={conditionStat(h1.conditions, code)} />
          ))}
        </ConditionList>
        <ContrastFooter>
          <SmallNote>Omnibus p: {fmt(h1.kruskal_p)}</SmallNote>
          <ContrastLine contrast={h1.c0_vs_strongest} label="Strongest vs C0" />
        </ContrastFooter>
      </StatsCard>

      <StatsCard title="H2 · Personalisation (P0→P1)">
        <StatsCaption>
          Paired: each rater scored the base (P0) and personalised (P1) pack for the same learner.
        </StatsCaption>
        <ConditionList>
          <ConditionRow code="P0 · base/class" stat={h2.paired_p0_p1.p0} />
          <ConditionRow code="P1 · personalised" stat={h2.paired_p0_p1.p1} />
        </ConditionList>
        <ContrastFooter>
          <PairedLine paired={h2.paired_p0_p1} />
        </ContrastFooter>
      </StatsCard>

      <StatsCard wide title="Inter-rater reliability">
        <StatsSummary>
          Krippendorff&apos;s α (ordinal): <Emphasis>{fmt(interRater.krippendorff_alpha)}</Emphasis> ·{" "}
          {interRater.n_raters} raters · {interRater.n_items} items
        </StatsSummary>
        <ReliabilityNotes notes={notes} />
      </StatsCard>
    </StatsGrid>
  );
}

/**
 * Renders the H1/H2 statistical analysis for a study: per-condition means, the
 * grounding (C0→C3) and personalisation (P0→P1) contrasts with significance + effect
 * sizes, and inter-rater reliability (Krippendorff's alpha). Underpowered on pilot data.
 */
export function ExperimentStatistics({
  statistics,
  isLoading,
}: {
  isLoading: boolean;
  statistics: ExperimentStatisticsData | undefined;
}) {
  const view = resolveLoaded(isLoading, statistics);
  switch (view.kind) {
    case "loading":
      return <TableSkeleton label="Computing statistics" />;
    case "missing":
      return null;
    case "ready":
      return <StatisticsGrid statistics={view.data} />;
    default:
      return assertNever(view);
  }
}
