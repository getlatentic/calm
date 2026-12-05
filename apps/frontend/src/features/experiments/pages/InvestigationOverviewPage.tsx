import { useStudyRatingsTally } from "@/features/study-ratings/useStudyRatings";
import { buttonVariants } from "@/shared/components/ui/button";
import { Section } from "@/shared/components/ui/Section";
import { Link } from "@/shared/router";

import { InvestigationExperimentsTable } from "../components/InvestigationExperimentsTable";
import { useInvestigation } from "../hooks/useInvestigations";
import { planVersionIdsOf } from "../lib/investigationPlanVersions";

function AddExperimentLink({ investigationId }: { investigationId: string }) {
  return (
    <Link
      className={buttonVariants({ size: "sm" })}
      href={`/research/experiments/new?investigationId=${investigationId}`}
    >
      Add experiment
    </Link>
  );
}

/** A study's lessons, each linked to its experiment, with the study's rating counts beside it. */
export default function InvestigationOverviewPage({ investigationId }: { investigationId: string }) {
  const investigation = useInvestigation(investigationId).data;
  const planVersionIds = planVersionIdsOf(investigation);
  const tallies = useStudyRatingsTally(planVersionIds).data ?? [];
  if (!investigation) {
    return null;
  }

  const isEnded = investigation.status === "ended";
  const aside = !isEnded && <AddExperimentLink investigationId={investigation.investigation_id} />;

  return (
    <Section aside={aside} title="Lessons">
      <InvestigationExperimentsTable experiments={investigation.experiments} tallies={tallies} />
    </Section>
  );
}
