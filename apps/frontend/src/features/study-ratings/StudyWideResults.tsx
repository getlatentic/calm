import { Section } from "@/shared/components/ui/Section";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/shared/components/ui/collapsible";

import { FigureCard } from "@/features/experiments/components/charts/FigureCard";

import { objectiveSeries } from "./chartData";
import { formatMeanOrDash } from "./chartLayout";
import { FavourableChart, SpreadChart } from "./ProportionCharts";
import { FavourableShares, Part2Choices } from "./ProportionTables";
import { ObjectiveLinesChart, Part1Chart, Part2Chart } from "./StudyResultsCharts";
import { ErrorNote } from "@/features/evaluation/components/Notice";

import { ColumnHeads } from "./ResultTable";
import type { StudyInstrument, StudyWideResults as StudyWideData } from "./types";
import { ChartPair } from "./ChartPair";
import { resolveResultsView } from "./resultsView";
import { assertNever } from "@/shared/lib/assertNever";
import { sortedUnique } from "@/shared/lib/sortedText";
import { useStudyInstrument, useStudyWideResults } from "./useStudyRatings";
import { Table, TableBody, TableCell, TableRow } from "@/shared/components/ui/table";
import { TableSkeleton } from "@/shared/components/data-table/TableSkeleton";

/** Each objective's means by condition, the numbers behind the objective chart. */
function ObjectiveTable({ series }: { series: ReturnType<typeof objectiveSeries> }) {
  const conditions = sortedUnique(series.flatMap((each) => Object.keys(each.means)));
  return (
    <Collapsible className="text-sm">
      <CollapsibleTrigger className="cursor-pointer text-left text-muted-foreground hover:text-foreground">
        Each objective&apos;s means · {series.length} objectives
      </CollapsibleTrigger>
      <CollapsibleContent className="mt-3 overflow-x-auto">
        <Table>
          <ColumnHeads label="Objective" columns={conditions} labelWidth="w-1/2" />
          <TableBody>
            {series.map((each) => (
              <TableRow key={each.key}>
                <TableCell className="align-top font-medium whitespace-normal text-foreground">
                  {each.text}
                  <p className="font-mono text-xs font-normal text-muted-foreground">{each.lesson}</p>
                </TableCell>
                {conditions.map((condition) => (
                  <TableCell key={condition}>{formatMeanOrDash(each.means[condition])}</TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CollapsibleContent>
    </Collapsible>
  );
}

function StudyResultSections({
  results,
  instrument,
}: {
  results: StudyWideData;
  instrument: StudyInstrument;
}) {
  const series = objectiveSeries(results.objectives);
  const showPart2 = results.part_2.length > 0;
  return (
    <>
      <Section
        title="Class revision notes"
        aside="Every lesson, rater and draw pooled; descriptive only"
      >
        <ChartPair>
          <FigureCard title="Mean score by criterion and condition" filename="study-part1-pooled">
            <Part1Chart results={results} criteria={instrument.part_1} />
          </FigureCard>
          <FigureCard
            title="Each objective across the conditions"
            filename="study-part1-objectives"
          >
            <ObjectiveLinesChart series={series} />
          </FigureCard>
        </ChartPair>
        <ChartPair>
          <FigureCard title="Share scored 4 or 5" filename="study-part1-favourable">
            <FavourableChart results={results} criteria={instrument.part_1} />
          </FigureCard>
          <FigureCard title="How the scores spread" filename="study-part1-spread">
            <SpreadChart results={results} />
          </FigureCard>
        </ChartPair>
        <FavourableShares results={results} criteria={instrument.part_1} />
        <ObjectiveTable series={series} />
      </Section>
      {showPart2 && (
        <Section title="Learner revision notes" aside="Every compared learner pooled">
          <FigureCard title="Which note raters preferred" filename="study-part2-pooled">
            <Part2Chart results={results} criteria={instrument.part_2} />
          </FigureCard>
          <Part2Choices results={results} criteria={instrument.part_2} />
        </Section>
      )}
    </>
  );
}

/**
 * A study's ratings across all its lessons, described: Part 1 pooled by criterion and
 * condition, each lesson objective as a data point across the conditions, and Part 2's
 * comparisons pooled. Nothing here is a test.
 */
export function StudyWideResults({ investigationId }: { investigationId: string }) {
  const resultsQuery = useStudyWideResults(investigationId, true);
  const instrumentQuery = useStudyInstrument();
  const view = resolveResultsView({
    isError: resultsQuery.isError || instrumentQuery.isError,
    results: resultsQuery.data,
    instrument: instrumentQuery.data,
  });
  switch (view.kind) {
    case "failed":
      return <ErrorNote>The study&apos;s results did not load. Refresh to try again.</ErrorNote>;
    case "loading":
      return <TableSkeleton label="Loading the study's results" />;
    case "ready":
      return <StudyResultSections results={view.results} instrument={view.instrument} />;
    default:
      return assertNever(view);
  }
}
