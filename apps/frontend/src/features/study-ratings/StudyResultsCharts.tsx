import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { CHART } from "@/features/experiments/components/charts/chartTheme";

import { conditionRows, ObjectiveSeries, part1Rows, part2Rows } from "./chartData";
import { conditionFill, conditionsOf, formatMean, objectiveLegendType, rowsChartHeight } from "./chartLayout";
import { AXIS, inkLabel, inOrder, OUTCOME_FILL } from "./chartStyle";
import { OUTCOMES } from "./lessonResults";
import { InstrumentCriterion, LessonResults } from "./types";

/** Part 1: each criterion's mean score out of 5, a bar per condition. */
export function Part1Chart({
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
        data={part1Rows(results, criteria)}
        margin={{ top: 8, right: 8, bottom: 4, left: -16 }}
      >
        <CartesianGrid stroke={CHART.line} vertical={false} />
        <XAxis dataKey="criterion" {...AXIS} />
        <YAxis domain={[1, 5]} ticks={[1, 2, 3, 4, 5]} {...AXIS} />
        <Tooltip formatter={(value) => formatMean(Number(value))} />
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

/** Part 2: for each criterion, how the comparisons split from P1 clearly better to P0. */
export function Part2Chart({
  results,
  criteria,
}: {
  criteria: InstrumentCriterion[];
  results: LessonResults;
}) {
  const rows = part2Rows(results, criteria);
  const labels = OUTCOMES.map((outcome) => outcome.label);
  return (
    <ResponsiveContainer height={rowsChartHeight(rows.length)} width="100%">
      <BarChart
        data={rows}
        layout="vertical"
        margin={{ top: 4, right: 8, bottom: 4, left: 8 }}
        stackOffset="expand"
      >
        <XAxis hide type="number" />
        <YAxis dataKey="criterion" type="category" width={140} {...AXIS} />
        <Tooltip formatter={(value) => `${String(value)}%`} />
        <Legend formatter={inkLabel} itemSorter={inOrder(labels)} wrapperStyle={{ fontSize: 12 }} />
        {labels.map((label, index) => (
          <Bar
            key={label}
            barSize={22}
            dataKey={label}
            fill={OUTCOME_FILL[index]}
            stackId="split"
          />
        ))}
      </BarChart>
    </ResponsiveContainer>
  );
}

const OBJECTIVE_LINE = {
  name: "Each objective",
  stroke: "#c9c3ba",
  strokeWidth: 1.25,
  dot: { r: 2, fill: "#c9c3ba", strokeWidth: 0 },
  connectNulls: true,
  isAnimationActive: false,
};

const MEAN_LINE = {
  name: "Mean over objectives",
  stroke: CHART.accent,
  strokeWidth: 3,
  dot: { r: 4, fill: CHART.accent, strokeWidth: 0 },
  isAnimationActive: false,
};

/**
 * Every lesson objective followed across the conditions, a thin line each, with the mean over
 * objectives drawn bold: each objective is one data point per condition.
 */
export function ObjectiveLinesChart({ series }: { series: ObjectiveSeries[] }) {
  return (
    <ResponsiveContainer height={300} width="100%">
      <LineChart data={conditionRows(series)} margin={{ top: 8, right: 16, bottom: 4, left: -16 }}>
        <CartesianGrid stroke={CHART.line} vertical={false} />
        <XAxis dataKey="condition" {...AXIS} />
        <YAxis domain={[1, 5]} ticks={[1, 2, 3, 4, 5]} {...AXIS} />
        <Legend formatter={inkLabel} wrapperStyle={{ fontSize: 12 }} />
        {series.map((each, index) => (
          <Line key={each.key} dataKey={each.key} legendType={objectiveLegendType(index)} {...OBJECTIVE_LINE} />
        ))}
        <Line dataKey="mean" {...MEAN_LINE} />
      </LineChart>
    </ResponsiveContainer>
  );
}
