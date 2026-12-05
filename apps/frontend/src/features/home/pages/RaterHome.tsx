import { useMyQueue } from "@/features/evaluation/hooks/useMyQueue";
import { PageSkeleton } from "@/shared/components/loading/LoadingSkeletons";
import { assertNever } from "@/shared/lib/assertNever";

import { RoleLanding } from "../components/RoleLanding";
import { LoadingMain, RoleHeader, RoleMain } from "../components/RoleParts";
import { resolveRaterHome } from "../services/raterHomeView";

/**
 * Rater home — queues appear only when there are assignments.
 *
 *  Calls ``/evaluation/my-queue``; reads the actor-bound rater profile and
 *  groups assignments by hypothesis. A queue card only renders if its array
 *  is non-empty, with the assignment count on it; a rater with nothing
 *  assigned sees the empty state instead of static cards that go nowhere.
 */
export function RaterHome({ greeting }: { greeting: string }) {
  const { data: queue, isLoading } = useMyQueue(true);
  const view = resolveRaterHome(isLoading, queue);

  switch (view.kind) {
    case "loading":
      return (
        <LoadingMain>
          <PageSkeleton label="Loading your assignments" />
        </LoadingMain>
      );
    case "noAssignments":
      return (
        <RoleMain>
          <RoleHeader
            eyebrow="Rater"
            lede="You have no assignments yet. A researcher will allocate lessons, focal learners, or source-audit items to you; once that's done, the relevant queues will appear here."
            title={`Welcome, ${greeting}`}
          />
        </RoleMain>
      );
    case "queues":
      return (
        <RoleLanding
          cards={view.cards}
          eyebrow="Rater"
          lede="Your assigned review work."
          title={`Welcome, ${greeting}`}
        />
      );
    default:
      return assertNever(view);
  }
}
