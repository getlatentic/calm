import type { ReactNode } from "react";

import { Link } from "@/shared/router";
import { LINK } from "@/shared/components/ui/table";
import { useStudyRatingsTally } from "@/features/study-ratings/useStudyRatings";

import { ExperimentDetail } from "../lib/experiments";

const succeeded = (status: string) => /succeed|complete|done/i.test(status);

function Figure({
  label,
  value,
  detail,
  children,
}: {
  label: string;
  value: ReactNode;
  detail?: string;
  children?: ReactNode;
}) {
  return (
    <div className="space-y-1 border-t border-(--line) pt-3">
      <p className="text-sm text-(--muted)">{label}</p>
      <p className="text-2xl font-semibold text-(--ink)">{value}</p>
      {detail ? <p className="text-sm text-(--ink-2)">{detail}</p> : null}
      {children ? <div className="flex flex-wrap gap-x-3 pt-1 text-sm">{children}</div> : null}
    </div>
  );
}

/** What a concluded experiment holds, read only, each figure linked to where it is read. */
export function ConcludedRecordCard({
  experiment,
  base,
}: {
  experiment: ExperimentDetail;
  base: string;
}) {
  const executions = experiment.executions ?? [];
  const h1 = executions.filter((execution) => execution.hypothesis === "H1");
  const h1Notes = h1
    .flatMap((execution) => execution.condition_runs ?? [])
    .filter((run) => succeeded(run.status));
  const conditions = [...new Set(h1Notes.map((run) => run.condition_code))].sort();
  const h2Runs = executions
    .filter((execution) => execution.hypothesis === "H2")
    .flatMap((execution) => execution.condition_runs ?? [])
    .filter((run) => succeeded(run.status));
  const learners = new Set(h2Runs.flatMap((run) => (run.learner_id ? [run.learner_id] : []))).size;
  const tally = useStudyRatingsTally(
    experiment.plan_version_id ? [experiment.plan_version_id] : []
  ).data?.[0];

  return (
    <div className="grid gap-6 py-2 sm:grid-cols-2 lg:grid-cols-4">
      <Figure label="Lesson" value="Plan and note">
        <Link href={`${base}/lesson-plan`} className={LINK}>
          Read →
        </Link>
      </Figure>
      <Figure
        label="Class revision notes"
        value={h1Notes.length}
        detail={h1.length > 1 ? `${h1.length} draws` : undefined}
      >
        {conditions.map((code) => (
          <Link key={code} href={`${base}/${code.toLowerCase()}`} className={LINK}>
            {code}
          </Link>
        ))}
      </Figure>
      <Figure
        label="Learner revision notes"
        value={h2Runs.length}
        detail={learners > 0 ? `${learners} learners` : "Not in the study's Part 2"}
      >
        {learners > 0 ? (
          <Link href={`${base}/h2`} className={LINK}>
            Compare P0 and P1 →
          </Link>
        ) : null}
      </Figure>
      <Figure
        label="Rater scores"
        value={tally?.scores ?? 0}
        detail={
          tally ? `${tally.judgements} comparisons · ${tally.raters} raters` : "None recorded"
        }
      >
        {tally ? (
          <Link href={`${base}/results`} className={LINK}>
            Results →
          </Link>
        ) : null}
      </Figure>
    </div>
  );
}
