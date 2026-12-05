import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { H2Pair } from "../../lib/experiments";
import { CHART, formatTooltipValue, learnerSeriesKey, seriesColor } from "./chartTheme";

/** H2 paired P0->P1 scores, one line per focal learner — the personalisation lift. */
export function H2PairedChart({ pairs }: { pairs: H2Pair[] }) {
  const usable = pairs.filter((pair) => pair.p0 !== null && pair.p1 !== null);
  if (usable.length === 0) {
    return (
      <p className="py-8 text-center text-sm text-muted-foreground">
        No paired P0/P1 ratings yet.
      </p>
    );
  }
  const stages: Record<string, number | string>[] = [
    { stage: "P0 base" },
    { stage: "P1 personalised" },
  ];
  usable.forEach((pair, index) => {
    const key = learnerSeriesKey(index);
    stages[0][key] = pair.p0 ?? 0;
    stages[1][key] = pair.p1 ?? 0;
  });

  return (
    <ResponsiveContainer height={260} width="100%">
      <LineChart data={stages} margin={{ top: 8, right: 12, bottom: 4, left: -12 }}>
        <CartesianGrid stroke={CHART.line} vertical={false} />
        <XAxis dataKey="stage" fontSize={12} stroke={CHART.muted} />
        <YAxis domain={[1, 5]} fontSize={12} stroke={CHART.muted} />
        <Tooltip formatter={formatTooltipValue} />
        <Legend wrapperStyle={{ fontSize: 11 }} />
        {usable.map((_pair, index) => (
          <Line
            key={index}
            dataKey={learnerSeriesKey(index)}
            dot={{ r: 3 }}
            stroke={seriesColor(index)}
            strokeWidth={2}
          />
        ))}
      </LineChart>
    </ResponsiveContainer>
  );
}
