import { Section } from "@/shared/components/ui/Section";
import { ROW_HEAD, TABLE, TD, TH } from "@/shared/components/ui/table";

import { OUTCOMES, outcomeCounts, overallMeans } from "./lessonResults";
import { InstrumentCriterion, LessonResults } from "./types";
import { useStudyInstrument, useStudyLessonResults } from "./useStudyRatings";

/** Stacked shares of the five outcomes: P1's side in the accent, P0's in grey. */
const OUTCOME_FILL = [
  "bg-(--accent)",
  "bg-(--accent)/45",
  "bg-(--line-2)",
  "bg-(--ink-2)/45",
  "bg-(--ink-2)",
];

function Mean({ mean, n }: { mean: number; n: number }) {
  return (
    <div className="space-y-1" title={`${n} scores`}>
      <p className="font-medium text-(--ink)">{mean.toFixed(2)}</p>
      <div className="h-1 w-20 bg-(--sunken)" aria-hidden>
        <div className="h-1 bg-(--ink-2)/50" style={{ width: `${(mean / 5) * 100}%` }} />
      </div>
    </div>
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
      <table className={TABLE}>
        <thead>
          <tr>
            <th className={`${TH} w-2/5`}>Criterion</th>
            {conditions.map((condition) => (
              <th key={condition} className={TH}>
                {condition}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {criteria.map((criterion) => (
            <tr key={criterion.id}>
              <th scope="row" className={ROW_HEAD}>
                {criterion.name}
              </th>
              {conditions.map((condition) => {
                const found = cell(criterion.id, condition);
                return (
                  <td key={condition} className={TD}>
                    {found ? <Mean mean={found.mean} n={found.n} /> : "—"}
                  </td>
                );
              })}
            </tr>
          ))}
          <tr>
            <th scope="row" className={`${ROW_HEAD} font-semibold`}>
              All criteria
            </th>
            {conditions.map((condition) => {
              const found = overall.get(condition);
              return (
                <td key={condition} className={TD}>
                  {found ? <Mean mean={found.mean} n={found.n} /> : "—"}
                </td>
              );
            })}
          </tr>
        </tbody>
      </table>
    </div>
  );
}

/** A side's comparisons, with how many were clear rather than slight. */
function Side({ clearly, slightly }: { clearly: number; slightly: number }) {
  return (
    <>
      <span className="font-medium text-(--ink)">{clearly + slightly}</span>
      {clearly + slightly > 0 ? (
        <span className="ml-1.5 text-xs text-(--muted)">{clearly} clearly</span>
      ) : null}
    </>
  );
}

function Part2Choices({
  results,
  criteria,
}: {
  results: LessonResults;
  criteria: InstrumentCriterion[];
}) {
  return (
    <div className="overflow-x-auto">
      <table className={TABLE}>
        <thead>
          <tr>
            <th className={`${TH} w-2/5`}>Criterion</th>
            <th className={TH} />
            <th className={TH}>P1 better</th>
            <th className={TH}>Same</th>
            <th className={TH}>P0 better</th>
          </tr>
        </thead>
        <tbody>
          {criteria.map((criterion) => {
            const counts = outcomeCounts(results.part_2, criterion.id);
            const total = counts.reduce((sum, count) => sum + count, 0);
            const [p1Clearly, p1Slightly, same, p0Slightly, p0Clearly] = counts;
            return (
              <tr key={criterion.id}>
                <th scope="row" className={ROW_HEAD}>
                  {criterion.name}
                </th>
                <td className={TD} title={`${total} comparisons`}>
                  <div className="mt-1.5 flex h-2 w-32 overflow-hidden bg-(--sunken)" aria-hidden>
                    {counts.map((count, index) => (
                      <div
                        key={OUTCOMES[index].label}
                        className={OUTCOME_FILL[index]}
                        style={{ width: total ? `${(count / total) * 100}%` : 0 }}
                      />
                    ))}
                  </div>
                </td>
                <td className={`${TD} whitespace-nowrap`}>
                  <Side clearly={p1Clearly} slightly={p1Slightly} />
                </td>
                <td className={`${TD} font-medium text-(--ink)`}>{same}</td>
                <td className={`${TD} whitespace-nowrap`}>
                  <Side clearly={p0Clearly} slightly={p0Slightly} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/**
 * One lesson's study ratings, described: Part 1's mean score per criterion for each
 * condition, and Part 2's comparisons counted by outcome. Every rater, draw and objective
 * is pooled, and nothing here is a test.
 */
export function StudyLessonResults({ planVersionId }: { planVersionId: string }) {
  const results = useStudyLessonResults(planVersionId).data;
  const instrument = useStudyInstrument().data;
  if (!results || !instrument) return <p className="text-sm text-(--muted)">Loading…</p>;
  return (
    <>
      <Section
        title="Class revision notes"
        aside="Mean score out of 5, over every rater, draw and objective"
      >
        <Part1Means results={results} criteria={instrument.part_1} />
      </Section>
      <Section
        title="Learner revision notes"
        aside="Which of each learner's notes raters preferred"
      >
        {results.part_2.length > 0 ? (
          <Part2Choices results={results} criteria={instrument.part_2} />
        ) : (
          <p className="text-sm text-(--ink-2)">Not in the study&apos;s Part 2.</p>
        )}
      </Section>
    </>
  );
}
