import { assertNever } from "@/shared/lib/assertNever";

import { type HeadlineCharts, resolveEvaluationCharts } from "../../lib/evaluationChartsView";
import { ExperimentStatistics } from "../../lib/experiments";
import { FigureCard } from "./FigureCard";
import { H1CompositeChart } from "./H1CompositeChart";
import { H1DimensionChart } from "./H1DimensionChart";
import { H2PairedChart } from "./H2PairedChart";
import { PairwiseEffectChart } from "./PairwiseEffectChart";
import { SourceGroundingChart } from "./SourceGroundingChart";

type EvaluationChartsProps = {
  statistics: ExperimentStatistics | undefined;
  /** "headline" = the three story charts; "full" = the complete dashboard suite. */
  variant?: "full" | "headline";
};

function HeadlineFigures({ charts }: { charts: HeadlineCharts }) {
  const { statistics, caption, h2Pairs } = charts;
  return (
    <>
      <FigureCard
        caption={caption}
        filename="h1-composite"
        title="H1 composite quality by condition"
      >
        <H1CompositeChart conditions={statistics.h1.conditions} />
      </FigureCard>
      <FigureCard caption={caption} filename="h2-paired" title="H2 personalisation lift (P0 → P1)">
        <H2PairedChart pairs={h2Pairs} />
      </FigureCard>
      <FigureCard caption={caption} filename="source-grounding" title="Source-grounding audit">
        <SourceGroundingChart audit={statistics.source_audit} />
      </FigureCard>
    </>
  );
}

function FullDashboard({ charts }: { charts: HeadlineCharts }) {
  const { statistics, caption } = charts;
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <HeadlineFigures charts={charts} />
      <FigureCard
        caption={caption}
        filename="h1-dimensions"
        title="H1 dimension scores by condition"
      >
        <H1DimensionChart dimensions={statistics.h1.dimensions} />
      </FigureCard>
      <FigureCard
        caption={caption}
        filename="pairwise-effects"
        title="Adjacent-condition effects"
      >
        <PairwiseEffectChart contrasts={statistics.h1.contrasts} />
      </FigureCard>
    </div>
  );
}

/** The protocol's planned charts (§6.4) driven by the experiment statistics payload. */
export function EvaluationCharts({ statistics, variant = "full" }: EvaluationChartsProps) {
  const view = resolveEvaluationCharts(statistics, variant);
  switch (view.kind) {
    case "full":
      return <FullDashboard charts={view.charts} />;
    case "headline":
      return (
        <div className="grid gap-4 lg:grid-cols-3">
          <HeadlineFigures charts={view.charts} />
        </div>
      );
    case "none":
      return null;
    default:
      return assertNever(view);
  }
}
