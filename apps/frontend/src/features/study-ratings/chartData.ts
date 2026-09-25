import { OUTCOMES, outcomeCounts, overallMeans } from "./lessonResults";
import { InstrumentCriterion, LessonResults } from "./types";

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

export type Part1Row = { criterion: string } & Record<string, number | string>;

/** One row per criterion, and one for all criteria, each condition's mean as a column. */
export function part1Rows(results: LessonResults, criteria: InstrumentCriterion[]): Part1Row[] {
  const rows: Part1Row[] = criteria.map((criterion) => {
    const row: Part1Row = { criterion: shortName(criterion) };
    for (const mean of results.part_1.filter((m) => m.criterion_id === criterion.id)) {
      row[mean.condition] = Number(mean.mean.toFixed(2));
    }
    return row;
  });
  const all: Part1Row = { criterion: "All criteria" };
  for (const [condition, mean] of overallMeans(results.part_1)) {
    all[condition] = Number(mean.mean.toFixed(2));
  }
  return [...rows, all];
}

export type Part2Row = { criterion: string; total: number } & Record<string, number | string>;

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
