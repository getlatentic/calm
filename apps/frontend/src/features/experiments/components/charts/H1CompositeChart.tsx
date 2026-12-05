import {
  Bar,
  BarChart,
  CartesianGrid,
  ErrorBar,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { GroupStat } from "../../lib/experiments";
import { CHART, formatTooltipValue } from "./chartTheme";

/** H1 composite quality (mean 1–5, 95% CI error bars) by condition. */
export function H1CompositeChart({ conditions }: { conditions: Record<string, GroupStat> }) {
  const data = Object.entries(conditions).map(([code, stat]) => ({
    code,
    mean: stat.mean ?? 0,
    ci: stat.ci ?? 0,
    n: stat.n,
  }));
  return (
    <ResponsiveContainer height={260} width="100%">
      <BarChart data={data} margin={{ top: 8, right: 8, bottom: 4, left: -12 }}>
        <CartesianGrid stroke={CHART.line} vertical={false} />
        <XAxis dataKey="code" fontSize={12} stroke={CHART.muted} />
        <YAxis allowDecimals domain={[1, 5]} fontSize={12} stroke={CHART.muted} />
        <Tooltip
          formatter={formatTooltipValue}
          labelStyle={{ color: CHART.ink }}
        />
        <Bar dataKey="mean" fill={CHART.accent} name="Mean (1–5)" radius={[2, 2, 0, 0]}>
          <ErrorBar dataKey="ci" direction="y" stroke={CHART.ink} strokeWidth={1} width={4} />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
