import { Link } from "@/shared/router";

import { Button } from "@/shared/components/ui/Button";
import { Section } from "@/shared/components/ui/Section";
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
 * Study detail: its lessons (which may span schools and subjects), each linked to its
 * experiment with the study's rating counts beside it, the in-app results rollup, and the
 * research-manager end-study action while the study runs.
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
  const planVersionIds = (investigation?.experiments ?? []).flatMap((experiment) =>
    experiment.plan_version_id ? [experiment.plan_version_id] : []
  );
  const tallyQuery = useStudyRatingsTally(planVersionIds);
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
    <main className="mx-auto w-full max-w-5xl space-y-8 px-6 py-8">
      <header className="space-y-1">
        <nav className="text-sm text-(--muted)">
          <Link href="/research" className="hover:text-(--ink)">
            Studies
          </Link>{" "}
          ›
        </nav>
        <div className="flex flex-wrap items-baseline justify-between gap-4">
          <h1 className="text-2xl font-semibold text-(--ink)">{investigation.title}</h1>
          {isEnded ? null : (
            <EndStudyControl
              isEnded={false}
              endedBy={investigation.ended_by}
              onEnd={() => endStudy.mutate()}
              isEnding={endStudy.isPending}
            />
          )}
        </div>
        <p className="text-sm text-(--muted)">
          <span className="font-mono">{investigation.investigation_code}</span> ·{" "}
          {investigation.experiment_count}{" "}
          {investigation.experiment_count === 1 ? "lesson" : "lessons"}
          {isEnded ? " · Ended" : ""}
        </p>
        {!isEnded && investigation.description ? (
          <p className="max-w-2xl text-sm text-(--ink-2)">{investigation.description}</p>
        ) : null}
      </header>

      <Section
        title="Lessons"
        aside={
          isEnded ? null : (
            <Link
              href={`/research/experiments/new?investigationId=${investigation.investigation_id}`}
            >
              <Button size="sm">Add experiment</Button>
            </Link>
          )
        }
      >
        <InvestigationExperimentsTable experiments={investigation.experiments} tallies={tallies} />
      </Section>

      {tallies.length === 0 || inAppPackets > 0 ? (
        <Section title="Results">
          <InvestigationResultsRollup
            rollup={resultsQuery.data}
            isLoading={resultsQuery.isLoading}
          />
        </Section>
      ) : null}
    </main>
  );
}
