import {
  Bar,
  BarChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { ContrastRow } from "../../lib/experiments";
import { CHART, deltaColor, formatTooltipValue } from "./chartTheme";

/** Adjacent-condition effect sizes (mean difference) — the staged ablation gains. */
export function PairwiseEffectChart({ contrasts }: { contrasts: ContrastRow[] }) {
  const data = contrasts.map((contrast) => ({
    label: `${contrast.to}−${contrast.from}`,
    delta: contrast.mean_diff,
    fill: deltaColor(contrast.mean_diff),
  }));
  if (data.length === 0) {
    return <p className="py-8 text-center text-sm text-muted-foreground">No adjacent contrasts yet.</p>;
  }
  return (
    <ResponsiveContainer height={240} width="100%">
      <BarChart data={data} margin={{ top: 8, right: 8, bottom: 4, left: -12 }}>
        <CartesianGrid stroke={CHART.line} vertical={false} />
        <XAxis dataKey="label" fontSize={12} stroke={CHART.muted} />
        <YAxis fontSize={12} stroke={CHART.muted} />
        <Tooltip formatter={formatTooltipValue} />
        <ReferenceLine stroke={CHART.muted} y={0} />
        <Bar dataKey="delta" name="Mean difference" radius={[2, 2, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}
