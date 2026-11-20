import { Section } from "@/shared/components/ui/Section";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/shared/components/ui/collapsible";

import { FigureCard } from "@/features/experiments/components/charts/FigureCard";

import { objectiveSeries } from "./chartData";
import { FavourableChart, SpreadChart } from "./ProportionCharts";
import { FavourableShares, Part2Choices } from "./ProportionTables";
import { ObjectiveLinesChart, Part1Chart, Part2Chart } from "./StudyResultsCharts";
import { useStudyInstrument, useStudyWideResults } from "./useStudyRatings";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";
import { TableSkeleton } from "@/shared/components/data-table/TableSkeleton";

/** Each objective's means by condition, the numbers behind the objective chart. */
function ObjectiveTable({ series }: { series: ReturnType<typeof objectiveSeries> }) {
  const conditions = [...new Set(series.flatMap((each) => Object.keys(each.means)))].sort();
  return (
    <Collapsible className="text-sm">
      <CollapsibleTrigger className="cursor-pointer text-left text-muted-foreground hover:text-foreground">
        Each objective&apos;s means · {series.length} objectives
      </CollapsibleTrigger>
      <CollapsibleContent className="mt-3 overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-1/2">Objective</TableHead>
              {conditions.map((condition) => (
                <TableHead key={condition} >
                  {condition}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {series.map((each) => (
              <TableRow key={each.key}>
                <TableCell className="align-top font-medium whitespace-normal text-foreground">
                  {each.text}
                  <p className="font-mono text-xs font-normal text-muted-foreground">{each.lesson}</p>
                </TableCell>
                {conditions.map((condition) => (
                  <TableCell key={condition} >
                    {each.means[condition]?.toFixed(2) ?? "—"}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CollapsibleContent>
    </Collapsible>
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
  const results = resultsQuery.data;
  const instrument = instrumentQuery.data;
  if (resultsQuery.isError || instrumentQuery.isError) return <p className="text-sm text-destructive">The study's results did not load. Refresh to try again.</p>;
  if (!results || !instrument) return <TableSkeleton label="Loading the study's results" />;
  const series = objectiveSeries(results.objectives);
  return (
    <>
      <Section
        title="Class revision notes"
        aside="Every lesson, rater and draw pooled; descriptive only"
      >
        <div className="grid gap-4 xl:grid-cols-2">
          <FigureCard title="Mean score by criterion and condition" filename="study-part1-pooled">
            <Part1Chart results={results} criteria={instrument.part_1} />
          </FigureCard>
          <FigureCard
            title="Each objective across the conditions"
            filename="study-part1-objectives"
          >
            <ObjectiveLinesChart series={series} />
          </FigureCard>
        </div>
        <div className="grid gap-4 xl:grid-cols-2">
          <FigureCard title="Share scored 4 or 5" filename="study-part1-favourable">
            <FavourableChart results={results} criteria={instrument.part_1} />
          </FigureCard>
          <FigureCard title="How the scores spread" filename="study-part1-spread">
            <SpreadChart results={results} />
          </FigureCard>
        </div>
        <FavourableShares results={results} criteria={instrument.part_1} />
        <ObjectiveTable series={series} />
      </Section>
      {results.part_2.length > 0 ? (
        <Section title="Learner revision notes" aside="Every compared learner pooled">
          <FigureCard title="Which note raters preferred" filename="study-part2-pooled">
            <Part2Chart results={results} criteria={instrument.part_2} />
          </FigureCard>
          <Part2Choices results={results} criteria={instrument.part_2} />
        </Section>
      ) : null}
    </>
  );
}
