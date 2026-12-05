import { CHART } from "@/features/experiments/components/charts/chartTheme";
import { sortedUnique } from "@/shared/lib/sortedText";

import type { ConditionMean } from "./types";

import { CONDITION_FILL } from "./chartStyle";

const ROW_HEIGHT = 44;
const CHART_PADDING = 60;

export const conditionsOf = (means: readonly ConditionMean[]): string[] =>
  sortedUnique(means.map((mean) => mean.condition));

export const conditionFill = (condition: string): string => CONDITION_FILL[condition] ?? CHART.info;

/** Height of a horizontal bar chart with one bar per row. */
export const rowsChartHeight = (rowCount: number): number => CHART_PADDING + rowCount * ROW_HEIGHT;

export const formatMean = (value: number): string => value.toFixed(2);

export const formatMeanOrDash = (value: number | undefined): string => (value === undefined ? "—" : formatMean(value));

/** Only the first thin line of the objectives is named in the legend. */
export const objectiveLegendType = (index: number): "line" | "none" => (index === 0 ? "line" : "none");
