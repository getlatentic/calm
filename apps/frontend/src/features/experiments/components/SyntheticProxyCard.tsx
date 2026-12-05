import type { ReactNode } from "react";

import { SyntheticRatingsSummary } from "../lib/experiments";
import { Chip } from "./Chip";
import { Emphasis, SmallNote } from "./ExperimentText";

const fmt = (value: number | null) => (value === null ? "—" : value.toFixed(2));

function ProxyPanel({ children }: { children: ReactNode }) {
  return (
    <div className="space-y-3 rounded-2xl border border-dashed border-primary/50 bg-accent/20 p-4">
      {children}
    </div>
  );
}

function ProxyHeader() {
  return (
    <header className="flex flex-wrap items-baseline justify-between gap-2">
      <span className="text-sm font-semibold text-primary">⟳ Synthetic rehearsal</span>
      <span className="text-xs text-muted-foreground">proxy — excluded from results</span>
    </header>
  );
}

function ProxyMean({ synthetic }: { synthetic: SyntheticRatingsSummary }) {
  return (
    <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1 text-sm">
      <span>
        Mean overall <Emphasis>{fmt(synthetic.mean_overall)}</Emphasis>
      </span>
      <span className="text-muted-foreground">
        N={synthetic.rating_count} · {synthetic.distinct_raters} synthetic raters
      </span>
    </div>
  );
}

function ConditionMeans({ conditions }: { conditions: [string, number | null][] }) {
  return (
    <ul className="flex flex-wrap gap-1.5">
      {conditions.map(([code, mean]) => (
        <li key={code}>
          <Chip tone="card">
            <Emphasis>{code}</Emphasis> {fmt(mean)}
          </Chip>
        </li>
      ))}
    </ul>
  );
}

/**
 * The synthetic dry-run (proxy) ratings, rendered as a visually-demoted card: dashed
 * border + muted tone to signal it sits *off* the reported pipeline. Shows the proxy
 * mean and the per-condition breakdown (the dry-run grounding signal), explicitly
 * labelled as excluded from the reported expert findings.
 */
export function SyntheticProxyCard({ synthetic }: { synthetic: SyntheticRatingsSummary }) {
  const conditions = Object.entries(synthetic.by_condition);
  const hasConditions = conditions.length > 0;
  return (
    <ProxyPanel>
      <ProxyHeader />
      <ProxyMean synthetic={synthetic} />
      {hasConditions && <ConditionMeans conditions={conditions} />}
      <SmallNote italic>
        A development dry run to pre-flight the pipeline. Not part of reported findings.
      </SmallNote>
    </ProxyPanel>
  );
}
