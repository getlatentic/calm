import { useExperiment } from "@/features/experiments/hooks/useExperiments";
import { TableSkeleton } from "@/shared/components/data-table/TableSkeleton";
import { assertNever } from "@/shared/lib/assertNever";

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
import { useExperimentAssignments, useRaters } from "../hooks/useRaterAssignments";
import { resolveAssignmentsPageView } from "../lib/assignmentViews";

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
    case "ended":
      return (
        <AssignmentsLayout>
          {concluded && <ConcludedRaters experiment={concluded} view={page.assignments} />}
        </AssignmentsLayout>
      );
    case "failed":
      return (
        <FailedPage>Couldn&apos;t load the assignment view for this experiment.</FailedPage>
      );
    case "loading":
      return (
        <LoadingPage>
          <TableSkeleton label="Loading assignments" />
        </LoadingPage>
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
          <H1Section experimentId={experimentId} raters={raters} slot={page.assignments.h1} />
          <H2Section experimentId={experimentId} raters={raters} slots={page.assignments.h2} />
          <AuditSection experimentId={experimentId} raters={raters} slots={page.assignments.audit} />
        </AssignmentsLayout>
      );
    default:
      return assertNever(page);
  }
}
