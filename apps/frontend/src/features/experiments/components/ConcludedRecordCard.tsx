import { Link } from "@/shared/router";

import { Card } from "@/shared/components/ui/Card";
import { useStudyRatingsTally } from "@/features/study-ratings/useStudyRatings";

import { ExperimentDetail } from "../lib/experiments";

const succeeded = (status: string) => /succeed|complete|done/i.test(status);

/**
 * What a concluded experiment holds, read only: its lesson, the notes each hypothesis
 * produced, and the ratings recorded about them, each linked to where it can be read.
 */
export function ConcludedRecordCard({
  experiment,
  base,
}: {
  experiment: ExperimentDetail;
  base: string;
}) {
  const executions = experiment.executions ?? [];
  const h1 = executions.filter((execution) => execution.hypothesis === "H1");
  const h2 = executions.filter((execution) => execution.hypothesis === "H2");
  const h1Notes = h1.flatMap((execution) => execution.condition_runs ?? []).filter((run) =>
    succeeded(run.status)
  );
  const conditions = [...new Set(h1Notes.map((run) => run.condition_code))].sort();
  const learners = new Set(
    h2.flatMap((execution) => execution.focal_cases ?? []).map((item) => item.learner_id)
  );
  const h2Notes = h2
    .flatMap((execution) => execution.condition_runs ?? [])
    .filter((run) => succeeded(run.status)).length;
  const tally = useStudyRatingsTally(
    experiment.plan_version_id ? [experiment.plan_version_id] : []
  ).data?.[0];

  return (
    <Card padding="lg" className="space-y-4">
      <div className="space-y-1">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-(--accent-deep)">
          Concluded · read only
        </p>
        <p className="text-sm text-(--ink-2)">
          This experiment has ended and its lesson is concluded. What it produced is read here, and
          none of it changes.
        </p>
      </div>
      <ul className="space-y-3 text-sm">
        <li>
          <Link href={`${base}/lesson-plan`} className="font-semibold text-(--accent-deep) hover:underline">
            The lesson plan and its lesson note →
          </Link>
        </li>
        <li className="space-y-1">
          <p className="text-(--ink)">
            H1: {h1Notes.length} class revision notes from {h1.length}{" "}
            {h1.length === 1 ? "generation" : "draws"}
          </p>
          <div className="flex flex-wrap gap-3">
            {conditions.map((code) => (
              <Link
                key={code}
                href={`${base}/${code.toLowerCase()}`}
                className="text-xs font-semibold text-(--accent-deep) hover:underline"
              >
                {code} →
              </Link>
            ))}
          </div>
        </li>
        <li className="space-y-1">
          <p className="text-(--ink)">
            H2: {h2Notes} learner revision notes for {learners.size} focal learners
          </p>
          {learners.size > 0 ? (
            <Link href={`${base}/h2`} className="text-xs font-semibold text-(--accent-deep) hover:underline">
              Compare each learner&apos;s P0 and P1 →
            </Link>
          ) : null}
        </li>
        {tally ? (
          <li className="text-(--ink)">
            The study&apos;s ratings: {tally.scores} Part 1 scores and {tally.judgements} Part 2
            judgements by {tally.raters} raters, shown beside each note.
          </li>
        ) : null}
      </ul>
    </Card>
  );
}
