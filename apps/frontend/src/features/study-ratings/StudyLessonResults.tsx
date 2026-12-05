import { Section } from "@/shared/components/ui/Section";


import { FigureCard } from "@/features/experiments/components/charts/FigureCard";

import { conditionsOf, formatMean } from "./chartLayout";
import { overallMeans } from "./lessonResults";
import { FavourableChart, SpreadChart } from "./ProportionCharts";
import { FavourableShares, Part2Choices } from "./ProportionTables";
import { Part1Chart, Part2Chart } from "./StudyResultsCharts";
import { ErrorNote, Notice } from "@/features/evaluation/components/Notice";

import { ColumnHeads, RowName, ScrollTable } from "./ResultTable";
import { ConditionMean, InstrumentCriterion, LessonResults, StudyInstrument } from "./types";
import { ChartPair } from "./ChartPair";
import { resolveResultsView } from "./resultsView";
import { assertNever } from "@/shared/lib/assertNever";
import { useStudyInstrument, useStudyLessonResults } from "./useStudyRatings";
import { TableBody, TableCell, TableRow } from "@/shared/components/ui/table";
import { TableSkeleton } from "@/shared/components/data-table/TableSkeleton";

function Mean({ mean, n }: { mean: number; n: number }) {
  return (
    <span className="font-medium text-foreground" title={`${n} scores`}>
      {formatMean(mean)}
    </span>
  );
}

function MeanOrDash({ found }: { found: ConditionMean | undefined }) {
  if (!found) return <>—</>;
  return <Mean mean={found.mean} n={found.n} />;
}

function MeanCells({
  conditions,
  cell,
}: {
  conditions: string[];
  cell: (condition: string) => ConditionMean | undefined;
}) {
  return (
    <>
      {conditions.map((condition) => (
        <TableCell key={condition}>
          <MeanOrDash found={cell(condition)} />
        </TableCell>
      ))}
    </>
  );
}

function Part1Means({
  results,
  criteria,
}: {
  results: LessonResults;
  criteria: InstrumentCriterion[];
}) {
  const conditions = conditionsOf(results.part_1);
  const overall = overallMeans(results.part_1);
  const cell = (criterionId: string, condition: string) =>
    results.part_1.find(
      (mean) => mean.criterion_id === criterionId && mean.condition === condition,
    );
  return (
    <ScrollTable>
      <ColumnHeads label="Criterion" columns={conditions} />
      <TableBody>
        {criteria.map((criterion) => (
          <TableRow key={criterion.id}>
            <RowName>{criterion.name}</RowName>
            <MeanCells conditions={conditions} cell={(condition) => cell(criterion.id, condition)} />
          </TableRow>
        ))}
        <TableRow>
          <RowName bold>All criteria</RowName>
          <MeanCells conditions={conditions} cell={(condition) => overall.get(condition)} />
        </TableRow>
      </TableBody>
    </ScrollTable>
  );
}

function Part2Results({ results, instrument }: { results: LessonResults; instrument: StudyInstrument }) {
  if (results.part_2.length === 0) return <Notice>Not in the study&apos;s Part 2.</Notice>;
  return (
    <>
      <FigureCard title="Which note raters preferred" filename="study-part2-preferences">
        <Part2Chart results={results} criteria={instrument.part_2} />
      </FigureCard>
      <Part2Choices results={results} criteria={instrument.part_2} />
    </>
  );
}

function LessonResultSections({
  results,
  instrument,
}: {
  results: LessonResults;
  instrument: StudyInstrument;
}) {
  return (
    <>
      <Section
        title="Class revision notes"
        aside="Every rater, draw and objective pooled"
      >
        <FigureCard title="Mean score by criterion and condition" filename="study-part1-means">
          <Part1Chart results={results} criteria={instrument.part_1} />
        </FigureCard>
        <Part1Means results={results} criteria={instrument.part_1} />
        <ChartPair>
          <FigureCard title="Share scored 4 or 5" filename="study-part1-favourable">
            <FavourableChart results={results} criteria={instrument.part_1} />
          </FigureCard>
          <FigureCard title="How the scores spread" filename="study-part1-spread">
            <SpreadChart results={results} />
          </FigureCard>
        </ChartPair>
        <FavourableShares results={results} criteria={instrument.part_1} />
      </Section>
      <Section
        title="Learner revision notes"
        aside="Which of each learner's notes raters preferred"
      >
        <Part2Results results={results} instrument={instrument} />
      </Section>
    </>
  );
}

/**
 * One lesson's study ratings, described: Part 1's mean score, share scored 4 or 5 and spread
 * per criterion for each condition, and Part 2's comparisons counted by outcome. Every rater, draw and objective
 * is pooled, and nothing here is a test.
 */
export function StudyLessonResults({ experimentId }: { experimentId: string }) {
  const resultsQuery = useStudyLessonResults(experimentId);
  const instrumentQuery = useStudyInstrument();
  const view = resolveResultsView({
    isError: resultsQuery.isError || instrumentQuery.isError,
    results: resultsQuery.data,
    instrument: instrumentQuery.data,
  });
  switch (view.kind) {
    case "failed":
      return <ErrorNote>The lesson&apos;s results did not load. Refresh to try again.</ErrorNote>;
    case "loading":
      return <TableSkeleton label="Loading the lesson's results" />;
    case "ready":
      return <LessonResultSections results={view.results} instrument={view.instrument} />;
    default:
      return assertNever(view);
  }
}
