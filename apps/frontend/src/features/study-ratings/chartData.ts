import { firstText } from "@/shared/lib/firstText";
import { sortedUnique } from "@/shared/lib/sortedText";

import { outcomeCounts, OUTCOMES, overallMeans } from "./lessonResults";
import { ConditionMean, InstrumentCriterion, LessonResults, ObjectiveMean } from "./types";

/** Short names for the instrument's criteria, for a chart's axis; the full name is the fallback. */
const SHORT: Record<string, string> = {
  curriculum_objective_alignment: "Objective",
  lesson_context_alignment: "Taught lesson",
  instructional_quality: "Correct & useful",
  learner_evidence_alignment: "Learner evidence",
  adaptive_calibration: "Support & challenge",
  instructional_integrity: "Correct & focused",
};

export const shortName = (criterion: InstrumentCriterion) => SHORT[criterion.id] ?? criterion.name;

export type Part1Row = Record<string, number | string> & { criterion: string };

/** Each condition's mean to two decimal places, keyed by condition. */
function meansByCondition(means: Iterable<ConditionMean>): Record<string, number> {
  return Object.fromEntries([...means].map((mean) => [mean.condition, Number(mean.mean.toFixed(2))]));
}

/** One row per criterion, and one for all criteria, each condition's mean as a column. */
export function part1Rows(results: LessonResults, criteria: InstrumentCriterion[]): Part1Row[] {
  const rows: Part1Row[] = criteria.map((criterion) => ({
    ...meansByCondition(results.part_1.filter((m) => m.criterion_id === criterion.id)),
    criterion: shortName(criterion),
  }));
  const all: Part1Row = { ...meansByCondition(overallMeans(results.part_1).values()), criterion: "All criteria" };
  return [...rows, all];
}

export type Part2Row = Record<string, number | string> & { criterion: string; total: number };

/** One row per criterion, each outcome's share of its comparisons, in percent. */
export function part2Rows(results: LessonResults, criteria: InstrumentCriterion[]): Part2Row[] {
  return criteria.map((criterion) => {
    const counts = outcomeCounts(results.part_2, criterion.id);
    const total = counts.reduce((sum, count) => sum + count, 0);
    const row: Part2Row = { criterion: shortName(criterion), total };
    OUTCOMES.forEach((outcome, index) => {
      row[outcome.label] = total ? Math.round((counts[index] / total) * 1000) / 10 : 0;
    });
    return row;
  });
}

/** One objective of one lesson, followed across the conditions. */
export type ObjectiveSeries = {
  key: string;
  lesson: string;
  means: Record<string, number>;
  text: string;
};

/** Each objective's means by condition, in lesson order. */
export function objectiveSeries(objectives: ObjectiveMean[]): ObjectiveSeries[] {
  const series = objectives.reduce((byKey, point) => {
    const key = `${point.lesson} · ${point.objective_id}`;
    const entry = byKey.get(key) ?? {
      key,
      lesson: point.lesson,
      text: firstText(point.objective_text) ?? point.objective_id,
      means: {},
    };
    entry.means[point.condition] = Number(point.mean.toFixed(2));
    return byKey.set(key, entry);
  }, new Map<string, ObjectiveSeries>());
  return [...series.values()].sort((a, b) => a.key.localeCompare(b.key));
}

export type ConditionRow = Record<string, number | string> & { condition: string; mean: number };

/** One row per condition: every objective's mean as a column, and the mean over objectives. */
export function conditionRows(series: ObjectiveSeries[]): ConditionRow[] {
  const conditions = sortedUnique(series.flatMap((each) => Object.keys(each.means)));
  return conditions.map((condition) => {
    const points = series.flatMap((each) =>
      Object.hasOwn(each.means, condition) ? [{ key: each.key, value: each.means[condition] }] : [],
    );
    const total = points.reduce((sum, point) => sum + point.value, 0);
    return {
      ...Object.fromEntries(points.map((point) => [point.key, point.value])),
      condition,
      mean: Number((total / points.length).toFixed(2)),
    };
  });
}
