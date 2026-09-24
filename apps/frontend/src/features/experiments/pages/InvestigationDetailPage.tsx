import { Link } from "@/shared/router";

import { Button } from "@/shared/components/ui/Button";
import { StudyRatingsRollup } from "@/features/study-ratings/StudyRatingsRollup";
import { useStudyRatingsTally } from "@/features/study-ratings/useStudyRatings";

import { EndStudyControl } from "../components/EndStudyControl";
import { InvestigationExperimentsTable } from "../components/InvestigationExperimentsTable";
import { InvestigationResultsRollup } from "../components/InvestigationResultsRollup";
import {
  useEndInvestigation,
  useInvestigation,
  useInvestigationResults,
} from "../hooks/useInvestigations";

/**
 * Study detail: the experiments that belong to this study (which may span schools and
 * subjects), each with its run status + open link, plus the rater results rollup and the
 * research-manager end-study action. Experiments are added via "Add experiment".
 */
export default function InvestigationDetailPage({
  investigationId,
}: {
  investigationId: string;
}) {
  const investigationQuery = useInvestigation(investigationId);
  const resultsQuery = useInvestigationResults(investigationId);
  const endStudy = useEndInvestigation(investigationId);

  const investigation = investigationQuery.data;
  const isEnded = investigation?.status === "ended";
  const lessons = (investigation?.experiments ?? []).flatMap((experiment) =>
    experiment.plan_version_id
      ? [
          {
            experimentId: experiment.experiment_id,
            code: experiment.experiment_code,
            planVersionId: experiment.plan_version_id,
          },
        ]
      : []
  );
  const tallyQuery = useStudyRatingsTally(lessons.map((lesson) => lesson.planVersionId));
  const tallies = tallyQuery.data ?? [];
  const inAppPackets = resultsQuery.data?.packet_count ?? 0;

  if (investigationQuery.isLoading) {
    return <p className="p-8 text-sm text-(--muted)">Loading study…</p>;
  }
  if (investigationQuery.isError || !investigation) {
    return (
      <main className="mx-auto max-w-3xl p-8 text-center">
        <h1 className="text-xl font-semibold text-(--ink)">Study not found</h1>
        <Link href="/research" className="mt-4 inline-block">
          <Button variant="ghost">Back to studies</Button>
        </Link>
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-5xl px-6 py-10">
      <header className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-(--muted)">Study</p>
          <h1 className="text-2xl font-semibold text-(--ink)">{investigation.title}</h1>
          {investigation.description ? (
            <p className="max-w-2xl text-sm text-(--muted)">{investigation.description}</p>
          ) : null}
          <p className="text-sm text-(--muted)">
            <span className="font-mono">{investigation.investigation_code}</span> ·{" "}
            {investigation.experiment_count} experiment
            {investigation.experiment_count === 1 ? "" : "s"}
          </p>
        </div>
        <div className="flex flex-col items-end gap-3">
          <Link href="/research">
            <Button variant="ghost">Back to list</Button>
          </Link>
          <EndStudyControl
            isEnded={isEnded}
            endedBy={investigation.ended_by}
            onEnd={() => endStudy.mutate()}
            isEnding={endStudy.isPending}
          />
        </div>
      </header>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-(--ink)">Experiments in this study</h2>
          {!isEnded ? (
            <Link
              href={`/research/experiments/new?investigationId=${investigation.investigation_id}`}
            >
              <Button size="sm">Add experiment</Button>
            </Link>
          ) : null}
        </div>
        <InvestigationExperimentsTable experiments={investigation.experiments} />
      </section>

      {tallies.length > 0 ? (
        <section className="mt-8 space-y-3">
          <h2 className="text-lg font-semibold text-(--ink)">The study&apos;s ratings</h2>
          <StudyRatingsRollup lessons={lessons} tallies={tallies} />
        </section>
      ) : null}

      {tallies.length === 0 || inAppPackets > 0 ? (
        <section className="mt-8 space-y-3">
          <h2 className="text-lg font-semibold text-(--ink)">Results rollup</h2>
          <InvestigationResultsRollup
            rollup={resultsQuery.data}
            isLoading={resultsQuery.isLoading}
          />
        </section>
      ) : null}
    </main>
  );
}
