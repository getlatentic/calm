import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { CHART, formatTooltipValue, H1_DIMENSION_LABELS, labelFor, seriesColor } from "./chartTheme";

type DimensionMeans = Record<string, Record<string, null | number>>;

/** H1 per-dimension means by condition (grouped bars) — shows which dimensions improve. */
export function H1DimensionChart({ dimensions }: { dimensions: DimensionMeans }) {
  const dimensionIds = Object.keys(dimensions);
  const codes = Array.from(
    new Set(dimensionIds.flatMap((id) => Object.keys(dimensions[id])))
  );
  const data = codes.map((code) => {
    const row: Record<string, number | string> = { code };
    dimensionIds.forEach((id) => {
      row[id] = dimensions[id][code] ?? 0;
    });
    return row;
  });

  return (
    <ResponsiveContainer height={280} width="100%">
      <BarChart data={data} margin={{ top: 8, right: 8, bottom: 4, left: -12 }}>
        <CartesianGrid stroke={CHART.line} vertical={false} />
        <XAxis dataKey="code" fontSize={12} stroke={CHART.muted} />
        <YAxis domain={[1, 5]} fontSize={12} stroke={CHART.muted} />
        <Tooltip formatter={formatTooltipValue} />
        <Legend wrapperStyle={{ fontSize: 11 }} />
        {dimensionIds.map((id, index) => (
          <Bar
            key={id}
            dataKey={id}
            fill={seriesColor(index)}
            name={labelFor(H1_DIMENSION_LABELS, id)}
            radius={[2, 2, 0, 0]}
          />
        ))}
      </BarChart>
    </ResponsiveContainer>
  );
}
