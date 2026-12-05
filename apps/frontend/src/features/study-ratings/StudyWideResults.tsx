import { ErrorNote } from "@/features/evaluation/components/Notice";
import { FigureCard } from "@/features/experiments/components/charts/FigureCard";
import { TableSkeleton } from "@/shared/components/data-table/TableSkeleton";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/shared/components/ui/collapsible";
import { Section } from "@/shared/components/ui/Section";
import { Table, TableBody, TableCell, TableRow } from "@/shared/components/ui/table";
import { assertNever } from "@/shared/lib/assertNever";
import { sortedUnique } from "@/shared/lib/sortedText";

import type { StudyInstrument, StudyWideResults as StudyWideData } from "./types";

import { objectiveSeries } from "./chartData";
import { formatMeanOrDash } from "./chartLayout";
import { ChartPair } from "./ChartPair";
import { FavourableChart, SpreadChart } from "./ProportionCharts";
import { FavourableShares, Part2Choices } from "./ProportionTables";
import { resolveResultsView } from "./resultsView";
import { ColumnHeads } from "./ResultTable";
import { ObjectiveLinesChart, Part1Chart, Part2Chart } from "./StudyResultsCharts";
import { useStudyInstrument, useStudyWideResults } from "./useStudyRatings";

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
          <ColumnHeads columns={conditions} label="Objective" labelWidth="w-1/2" />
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
  instrument: StudyInstrument;
  results: StudyWideData;
}) {
  const series = objectiveSeries(results.objectives);
  const showPart2 = results.part_2.length > 0;
  return (
    <>
      <Section
        aside="Every lesson, rater and draw pooled; descriptive only"
        title="Class revision notes"
      >
        <ChartPair>
          <FigureCard filename="study-part1-pooled" title="Mean score by criterion and condition">
            <Part1Chart criteria={instrument.part_1} results={results} />
          </FigureCard>
          <FigureCard
            filename="study-part1-objectives"
            title="Each objective across the conditions"
          >
            <ObjectiveLinesChart series={series} />
          </FigureCard>
        </ChartPair>
        <ChartPair>
          <FigureCard filename="study-part1-favourable" title="Share scored 4 or 5">
            <FavourableChart criteria={instrument.part_1} results={results} />
          </FigureCard>
          <FigureCard filename="study-part1-spread" title="How the scores spread">
            <SpreadChart results={results} />
          </FigureCard>
        </ChartPair>
        <FavourableShares criteria={instrument.part_1} results={results} />
        <ObjectiveTable series={series} />
      </Section>
      {showPart2 && (
        <Section aside="Every compared learner pooled" title="Learner revision notes">
          <FigureCard filename="study-part2-pooled" title="Which note raters preferred">
            <Part2Chart criteria={instrument.part_2} results={results} />
          </FigureCard>
          <Part2Choices criteria={instrument.part_2} results={results} />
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
      return <StudyResultSections instrument={view.instrument} results={view.results} />;
    default:
      return assertNever(view);
  }
}
