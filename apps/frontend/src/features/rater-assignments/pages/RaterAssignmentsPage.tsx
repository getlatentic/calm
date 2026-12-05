import { useExperiment } from "@/features/experiments/hooks/useExperiments";
import { TableSkeleton } from "@/shared/components/data-table/TableSkeleton";

import {
  AssignmentsLayout,
  Description,
  FailedPage,
  LoadingPage,
} from "../components/AssignmentParts";
import { BlindingKeySection } from "../components/BlindingKeySection";
import { BundleSection } from "../components/BundleSection";
import { ConcludedRaters } from "../components/ConcludedRaters";
import { AuditSection, H1Section, H2Section } from "../components/SlotSections";
import { assertNever } from "@/shared/lib/assertNever";
import { resolveAssignmentsPageView } from "../lib/assignmentViews";
import { useExperimentAssignments, useRaters } from "../hooks/useRaterAssignments";

/** Admin / researcher view: assign raters to every slot of one experiment. */
export function RaterAssignmentsPage({ experimentId }: { experimentId: string }) {
  const { data: view, isLoading, isError } = useExperimentAssignments(experimentId);
  const { data: raters = [] } = useRaters();
  const { data: experiment } = useExperiment(experimentId);

  const concluded = experiment ?? null;
  const page = resolveAssignmentsPageView({
    isLoading,
    isError,
    assignments: view,
    lifecycleEnded: experiment?.lifecycle_status === "ended",
  });

  switch (page.kind) {
    case "loading":
      return (
        <LoadingPage>
          <TableSkeleton label="Loading assignments" />
        </LoadingPage>
      );
    case "failed":
      return (
        <FailedPage>Couldn&apos;t load the assignment view for this experiment.</FailedPage>
      );
    case "ended":
      return (
        <AssignmentsLayout>
          {concluded && <ConcludedRaters experiment={concluded} view={page.assignments} />}
        </AssignmentsLayout>
      );
    case "open":
      return (
        <AssignmentsLayout>
          <Description>
            Up to 3 raters for the lesson and for each focal learner; each audit item takes 2
            raters and an adjudicator.
          </Description>
          <BundleSection experimentId={experimentId} raters={raters} />
          <BlindingKeySection experimentId={experimentId} />
          <H1Section experimentId={experimentId} slot={page.assignments.h1} raters={raters} />
          <H2Section experimentId={experimentId} slots={page.assignments.h2} raters={raters} />
          <AuditSection experimentId={experimentId} slots={page.assignments.audit} raters={raters} />
        </AssignmentsLayout>
      );
    default:
      return assertNever(page);
  }
}
