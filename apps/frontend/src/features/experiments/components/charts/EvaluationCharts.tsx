import { type HeadlineCharts, resolveEvaluationCharts } from "../../lib/evaluationChartsView";
import { ExperimentStatistics } from "../../lib/experiments";
import { assertNever } from "@/shared/lib/assertNever";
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
        title="H1 composite quality by condition"
        caption={caption}
        filename="h1-composite"
      >
        <H1CompositeChart conditions={statistics.h1.conditions} />
      </FigureCard>
      <FigureCard title="H2 personalisation lift (P0 → P1)" caption={caption} filename="h2-paired">
        <H2PairedChart pairs={h2Pairs} />
      </FigureCard>
      <FigureCard title="Source-grounding audit" caption={caption} filename="source-grounding">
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
        title="H1 dimension scores by condition"
        caption={caption}
        filename="h1-dimensions"
      >
        <H1DimensionChart dimensions={statistics.h1.dimensions} />
      </FigureCard>
      <FigureCard
        title="Adjacent-condition effects"
        caption={caption}
        filename="pairwise-effects"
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
    case "none":
      return null;
    case "headline":
      return (
        <div className="grid gap-4 lg:grid-cols-3">
          <HeadlineFigures charts={view.charts} />
        </div>
      );
    case "full":
      return <FullDashboard charts={view.charts} />;
    default:
      return assertNever(view);
  }
}
