import { OUTCOMES, outcomeCounts, overallMeans } from "./lessonResults";
import { InstrumentCriterion, LessonResults } from "./types";
import { useStudyInstrument, useStudyLessonResults } from "./useStudyRatings";

const TABLE = "w-full border-collapse text-sm";
const TH =
  "border-b border-(--line) px-3 pb-2 text-left text-[11px] font-medium uppercase tracking-[0.08em] whitespace-nowrap text-(--muted)";
const TD = "border-b border-(--line) px-3 py-3 align-top";

/** Stacked shares of the five outcomes, P1's side in the accent, P0's in ink. */
const OUTCOME_FILL = [
  "bg-(--accent-deep)",
  "bg-(--accent)",
  "bg-(--line-2)",
  "bg-(--ink-2)",
  "bg-(--ink)",
];

function Mean({ mean, n }: { mean: number; n: number }) {
  return (
    <div className="space-y-1">
      <p>
        <span className="font-semibold text-(--ink)">{mean.toFixed(2)}</span>
        <span className="ml-1 text-xs text-(--muted)">n={n}</span>
      </p>
      <div className="h-1 w-24 bg-(--sunken)" aria-hidden>
        <div className="h-1 bg-(--accent)" style={{ width: `${(mean / 5) * 100}%` }} />
      </div>
    </div>
  );
}

function Part1Means({ results, criteria }: { results: LessonResults; criteria: InstrumentCriterion[] }) {
  const conditions = [...new Set(results.part_1.map((mean) => mean.condition))].sort();
  const overall = overallMeans(results.part_1);
  const cell = (criterionId: string, condition: string) =>
    results.part_1.find((mean) => mean.criterion_id === criterionId && mean.condition === condition);
  return (
    <div className="overflow-x-auto">
      <table className={TABLE}>
        <thead>
          <tr>
            <th className={TH}>Criterion (1–5)</th>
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
              <th scope="row" className={`${TD} text-left font-medium text-(--ink)`}>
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
            <th scope="row" className={`${TD} text-left font-semibold text-(--ink)`}>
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

function Part2Choices({ results, criteria }: { results: LessonResults; criteria: InstrumentCriterion[] }) {
  return (
    <div className="overflow-x-auto">
      <table className={TABLE}>
        <thead>
          <tr>
            <th className={TH}>Criterion</th>
            <th className={TH}>Share</th>
            {OUTCOMES.map((outcome) => (
              <th key={outcome.label} className={TH}>
                {outcome.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {criteria.map((criterion) => {
            const counts = outcomeCounts(results.part_2, criterion.id);
            const total = counts.reduce((sum, count) => sum + count, 0);
            return (
              <tr key={criterion.id}>
                <th scope="row" className={`${TD} text-left font-medium text-(--ink)`}>
                  {criterion.name}
                  <span className="ml-1 text-xs font-normal text-(--muted)">n={total}</span>
                </th>
                <td className={TD}>
                  <div className="flex h-2 w-40 overflow-hidden bg-(--sunken)" aria-hidden>
                    {counts.map((count, index) => (
                      <div
                        key={OUTCOMES[index].label}
                        className={OUTCOME_FILL[index]}
                        style={{ width: total ? `${(count / total) * 100}%` : 0 }}
                      />
                    ))}
                  </div>
                </td>
                {counts.map((count, index) => (
                  <td key={OUTCOMES[index].label} className={TD}>
                    {count}
                  </td>
                ))}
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
  if (!results || !instrument) {
    return <p className="text-sm text-(--muted)">Loading the study&apos;s ratings…</p>;
  }
  return (
    <div className="space-y-6">
      <p className="text-sm text-(--muted)">
        Described for this lesson only, with every rater, draw and objective pooled. The
        study&apos;s tests are across all its lessons and are reported in the thesis.
      </p>
      {results.part_1.length > 0 ? (
        <section className="space-y-2">
          <h4 className="text-sm font-semibold text-(--ink)">
            Part 1 · class revision notes by condition
          </h4>
          <Part1Means results={results} criteria={instrument.part_1} />
        </section>
      ) : null}
      {results.part_2.length > 0 ? (
        <section className="space-y-2">
          <h4 className="text-sm font-semibold text-(--ink)">
            Part 2 · each learner&apos;s P1 against their P0
          </h4>
          <Part2Choices results={results} criteria={instrument.part_2} />
        </section>
      ) : (
        <p className="text-sm text-(--ink-2)">
          The study&apos;s Part 2 did not include this lesson, so no learner notes were compared.
        </p>
      )}
    </div>
  );
}
