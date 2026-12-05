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

import { CHART } from "@/features/experiments/components/charts/chartTheme";

import { conditionFill, conditionsOf, rowsChartHeight } from "./chartLayout";
import { AXIS, inkLabel, inOrder } from "./chartStyle";
import { favourableRows, SCORE_LABELS, spreadRows } from "./proportions";
import { InstrumentCriterion, LessonResults } from "./types";

/** Scores 1 to 3 in greys, 4 in a pale accent, 5 in the accent. */
const SCORE_FILL = ["#6f6862", "#a39c93", "#d6d1c9", "#e3a684", CHART.accent];

const percent = (value: unknown) => `${Number(value).toFixed(1)}%`;

/** Part 1: each criterion's share of scores at 4 or 5, a bar per condition. */
export function FavourableChart({
  results,
  criteria,
}: {
  criteria: InstrumentCriterion[];
  results: LessonResults;
}) {
  const conditions = conditionsOf(results.part_1);
  return (
    <ResponsiveContainer height={270} width="100%">
      <BarChart
        data={favourableRows(results, criteria)}
        margin={{ top: 8, right: 8, bottom: 4, left: -8 }}
      >
        <CartesianGrid stroke={CHART.line} vertical={false} />
        <XAxis dataKey="criterion" {...AXIS} />
        <YAxis domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} unit="%" {...AXIS} />
        <Tooltip formatter={percent} />
        <Legend
          formatter={inkLabel}
          itemSorter={inOrder(conditions)}
          wrapperStyle={{ fontSize: 12 }}
        />
        {conditions.map((condition) => (
          <Bar
            key={condition}
            dataKey={condition}
            fill={conditionFill(condition)}
            radius={[2, 2, 0, 0]}
          />
        ))}
      </BarChart>
    </ResponsiveContainer>
  );
}

/** Part 1: how each condition's scores spread over the scale, every criterion pooled. */
export function SpreadChart({ results }: { results: LessonResults }) {
  const rows = spreadRows(results);
  const labels = [...SCORE_LABELS];
  return (
    <ResponsiveContainer height={rowsChartHeight(rows.length)} width="100%">
      <BarChart
        data={rows}
        layout="vertical"
        margin={{ top: 4, right: 8, bottom: 4, left: -16 }}
        stackOffset="expand"
      >
        <XAxis hide type="number" />
        <YAxis dataKey="condition" type="category" {...AXIS} />
        <Tooltip formatter={percent} />
        <Legend formatter={inkLabel} itemSorter={inOrder(labels)} wrapperStyle={{ fontSize: 12 }} />
        {labels.map((label, i) => (
          <Bar key={label} barSize={22} dataKey={label} fill={SCORE_FILL[i]} stackId="spread" />
        ))}
      </BarChart>
    </ResponsiveContainer>
  );
}
