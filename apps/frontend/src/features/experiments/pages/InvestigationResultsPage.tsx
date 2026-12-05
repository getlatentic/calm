import { StudyWideResults } from "@/features/study-ratings/StudyWideResults";
import { useStudyRatingsTally } from "@/features/study-ratings/useStudyRatings";
import { TableSkeleton } from "@/shared/components/data-table/TableSkeleton";
import { Section } from "@/shared/components/ui/Section";

import { InvestigationResultsRollup } from "../components/InvestigationResultsRollup";
import { useInvestigation, useInvestigationResults } from "../hooks/useInvestigations";
import { planVersionIdsOf } from "../lib/investigationPlanVersions";

/**
 * A study's results across its lessons: the study's own ratings charted when it has them,
 * and the ratings made in the app rolled up whenever there are any.
 */
export default function InvestigationResultsPage({ investigationId }: { investigationId: string }) {
  const investigation = useInvestigation(investigationId).data;
  const resultsQuery = useInvestigationResults(investigationId);
  const planVersionIds = planVersionIdsOf(investigation);
  const tallyQuery = useStudyRatingsTally(planVersionIds);
  const hasStudyRatings = (tallyQuery.data ?? []).length > 0;
  const inAppPackets = resultsQuery.data?.packet_count ?? 0;
  const showRollup = !hasStudyRatings || inAppPackets > 0;
  if (!investigation || tallyQuery.isLoading) {
    return <TableSkeleton label="Loading results" />;
  }

  return (
    <>
      {hasStudyRatings && <StudyWideResults investigationId={investigationId} />}
      {showRollup && (
        <Section title="Ratings made in the app">
          <InvestigationResultsRollup
            isLoading={resultsQuery.isLoading}
            rollup={resultsQuery.data}
          />
        </Section>
      )}
    </>
  );
}
