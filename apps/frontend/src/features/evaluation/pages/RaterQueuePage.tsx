import { ListPage } from "@/shared/components/data-table/ListPage";
import { PageHeader } from "@/shared/components/layouts/PageHeader";

import type { EvaluationHypothesis } from "../types";

import { NextItemLink } from "../components/NextItemLink";
import { RaterQueueBody } from "../components/RaterQueueBody";
import { useWorkQueuePage } from "../hooks/useEvaluation";
import { useRaterSession } from "../hooks/useRaterSession";
import { queueLede } from "../services/queueLede";
import { workKindOf } from "../services/workItems";

const TITLE: Record<EvaluationHypothesis, string> = { H1: "Revision-note reviews", H2: "Learner comparisons" };

/** One kind of rating work at a time, so the two queues stay operationally separate. */
export function RaterQueuePage({ hypothesis }: { hypothesis: EvaluationHypothesis }) {
  const { session, isHydrated } = useRaterSession();
  const queue = useWorkQueuePage(session?.rater_id, workKindOf(hypothesis));
  const { data } = queue.query;

  return (
    <ListPage
      header={
        <PageHeader
          action={<NextItemLink label="Continue next" queue={data} />}
          lede={queueLede(data)}
          title={TITLE[hypothesis]}
        />
      }
    >
      <RaterQueueBody
        empty="No revision notes are ready for review yet."
        isHydrated={isHydrated}
        queue={queue}
        session={session}
        signedOut="Sign in with your rater account to view this queue."
      />
    </ListPage>
  );
}
