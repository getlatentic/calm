import { ListPage } from "@/shared/components/data-table/ListPage";
import { PageHeader } from "@/shared/components/layouts/PageHeader";

import { NextItemLink } from "../components/NextItemLink";
import { WorkQueueTable } from "../components/WorkQueueTable";
import { useWorkQueuePage } from "../hooks/useEvaluation";
import { useRaterSession } from "../hooks/useRaterSession";
import { workKindOf } from "../services/workItems";
import type { EvaluationHypothesis } from "../types";

const TITLE: Record<EvaluationHypothesis, string> = { H1: "Revision-note reviews", H2: "Learner comparisons" };

/** One kind of rating work at a time, so the two queues stay operationally separate. */
export function RaterQueuePage({ hypothesis }: { hypothesis: EvaluationHypothesis }) {
  const { session, isHydrated } = useRaterSession();
  const queue = useWorkQueuePage(session?.rater_id, workKindOf(hypothesis));
  const data = queue.query.data;

  return (
    <ListPage
      header={
        <PageHeader
          title={TITLE[hypothesis]}
          lede={data ? `${data.to_rate} of ${data.total} still to rate.` : undefined}
          action={<NextItemLink queue={data} label="Continue next" />}
        />
      }
    >
      {!isHydrated ? null : session ? (
        <WorkQueueTable queue={queue} empty="No revision notes are ready for review yet." />
      ) : (
        <p className="text-sm text-muted-foreground">Sign in with your rater account to view this queue.</p>
      )}
    </ListPage>
  );
}
