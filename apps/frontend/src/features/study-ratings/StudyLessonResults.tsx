import { ErrorNote, Notice } from "@/features/evaluation/components/Notice";
import { FigureCard } from "@/features/experiments/components/charts/FigureCard";
import { TableSkeleton } from "@/shared/components/data-table/TableSkeleton";
import { Section } from "@/shared/components/ui/Section";
import { TableBody, TableCell, TableRow } from "@/shared/components/ui/table";
import { assertNever } from "@/shared/lib/assertNever";

import { conditionsOf, formatMean } from "./chartLayout";
import { ChartPair } from "./ChartPair";
import { overallMeans } from "./lessonResults";
import { FavourableChart, SpreadChart } from "./ProportionCharts";
import { FavourableShares, Part2Choices } from "./ProportionTables";
import { resolveResultsView } from "./resultsView";
import { ColumnHeads, RowName, ScrollTable } from "./ResultTable";
import { Part1Chart, Part2Chart } from "./StudyResultsCharts";
import { ConditionMean, InstrumentCriterion, LessonResults, StudyInstrument } from "./types";
import { useStudyInstrument, useStudyLessonResults } from "./useStudyRatings";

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
  cell: (condition: string) => ConditionMean | undefined;
  conditions: string[];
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
  criteria: InstrumentCriterion[];
  results: LessonResults;
}) {
  const conditions = conditionsOf(results.part_1);
  const overall = overallMeans(results.part_1);
  const cell = (criterionId: string, condition: string) =>
    results.part_1.find(
      (mean) => mean.criterion_id === criterionId && mean.condition === condition,
    );
  return (
    <ScrollTable>
      <ColumnHeads columns={conditions} label="Criterion" />
      <TableBody>
        {criteria.map((criterion) => (
          <TableRow key={criterion.id}>
            <RowName>{criterion.name}</RowName>
            <MeanCells cell={(condition) => cell(criterion.id, condition)} conditions={conditions} />
          </TableRow>
        ))}
        <TableRow>
          <RowName bold>All criteria</RowName>
          <MeanCells cell={(condition) => overall.get(condition)} conditions={conditions} />
        </TableRow>
      </TableBody>
    </ScrollTable>
  );
}

function Part2Results({ results, instrument }: { instrument: StudyInstrument; results: LessonResults; }) {
  if (results.part_2.length === 0) return <Notice>Not in the study&apos;s Part 2.</Notice>;
  return (
    <>
      <FigureCard filename="study-part2-preferences" title="Which note raters preferred">
        <Part2Chart criteria={instrument.part_2} results={results} />
      </FigureCard>
      <Part2Choices criteria={instrument.part_2} results={results} />
    </>
  );
}

function LessonResultSections({
  results,
  instrument,
}: {
  instrument: StudyInstrument;
  results: LessonResults;
}) {
  return (
    <>
      <Section
        aside="Every rater, draw and objective pooled"
        title="Class revision notes"
      >
        <FigureCard filename="study-part1-means" title="Mean score by criterion and condition">
          <Part1Chart criteria={instrument.part_1} results={results} />
        </FigureCard>
        <Part1Means criteria={instrument.part_1} results={results} />
        <ChartPair>
          <FigureCard filename="study-part1-favourable" title="Share scored 4 or 5">
            <FavourableChart criteria={instrument.part_1} results={results} />
          </FigureCard>
          <FigureCard filename="study-part1-spread" title="How the scores spread">
            <SpreadChart results={results} />
          </FigureCard>
        </ChartPair>
        <FavourableShares criteria={instrument.part_1} results={results} />
      </Section>
      <Section
        aside="Which of each learner's notes raters preferred"
        title="Learner revision notes"
      >
        <Part2Results instrument={instrument} results={results} />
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
      return <LessonResultSections instrument={view.instrument} results={view.results} />;
    default:
      return assertNever(view);
  }
}
