import { Section } from "@/shared/components/ui/Section";


import { FigureCard } from "@/features/experiments/components/charts/FigureCard";

import { overallMeans } from "./lessonResults";
import { FavourableChart, SpreadChart } from "./ProportionCharts";
import { FavourableShares, Part2Choices } from "./ProportionTables";
import { Part1Chart, Part2Chart } from "./StudyResultsCharts";
import { InstrumentCriterion, LessonResults } from "./types";
import { useStudyInstrument, useStudyLessonResults } from "./useStudyRatings";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";
import { TableSkeleton } from "@/shared/components/data-table/TableSkeleton";

function Mean({ mean, n }: { mean: number; n: number }) {
  return (
    <span className="font-medium text-foreground" title={`${n} scores`}>
      {mean.toFixed(2)}
    </span>
  );
}

function Part1Means({
  results,
  criteria,
}: {
  results: LessonResults;
  criteria: InstrumentCriterion[];
}) {
  const conditions = [...new Set(results.part_1.map((mean) => mean.condition))].sort();
  const overall = overallMeans(results.part_1);
  const cell = (criterionId: string, condition: string) =>
    results.part_1.find(
      (mean) => mean.criterion_id === criterionId && mean.condition === condition,
    );
  return (
    <div className="overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-2/5">Criterion</TableHead>
            {conditions.map((condition) => (
              <TableHead key={condition} >
                {condition}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {criteria.map((criterion) => (
            <TableRow key={criterion.id}>
              <TableHead scope="row" className="align-top font-medium whitespace-normal text-foreground">
                {criterion.name}
              </TableHead>
              {conditions.map((condition) => {
                const found = cell(criterion.id, condition);
                return (
                  <TableCell key={condition} >
                    {found ? <Mean mean={found.mean} n={found.n} /> : "—"}
                  </TableCell>
                );
              })}
            </TableRow>
          ))}
          <TableRow>
            <TableHead scope="row" className="align-top font-medium whitespace-normal text-foreground font-semibold">
              All criteria
            </TableHead>
            {conditions.map((condition) => {
              const found = overall.get(condition);
              return (
                <TableCell key={condition} >
                  {found ? <Mean mean={found.mean} n={found.n} /> : "—"}
                </TableCell>
              );
            })}
          </TableRow>
        </TableBody>
      </Table>
    </div>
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
  const results = resultsQuery.data;
  const instrument = instrumentQuery.data;
  if (resultsQuery.isError || instrumentQuery.isError) return <p className="text-sm text-destructive">The lesson's results did not load. Refresh to try again.</p>;
  if (!results || !instrument) return <TableSkeleton label="Loading the lesson's results" />;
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
        <div className="grid gap-4 xl:grid-cols-2">
          <FigureCard title="Share scored 4 or 5" filename="study-part1-favourable">
            <FavourableChart results={results} criteria={instrument.part_1} />
          </FigureCard>
          <FigureCard title="How the scores spread" filename="study-part1-spread">
            <SpreadChart results={results} />
          </FigureCard>
        </div>
        <FavourableShares results={results} criteria={instrument.part_1} />
      </Section>
      <Section
        title="Learner revision notes"
        aside="Which of each learner's notes raters preferred"
      >
        {results.part_2.length > 0 ? (
          <>
            <FigureCard title="Which note raters preferred" filename="study-part2-preferences">
              <Part2Chart results={results} criteria={instrument.part_2} />
            </FigureCard>
            <Part2Choices results={results} criteria={instrument.part_2} />
          </>
        ) : (
          <p className="text-sm text-muted-foreground">Not in the study&apos;s Part 2.</p>
        )}
      </Section>
    </>
  );
}
