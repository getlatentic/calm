import { ListPage } from "@/shared/components/data-table/ListPage";
import { PageHeader } from "@/shared/components/layouts/PageHeader";

import { NextItemLink } from "../components/NextItemLink";
import { RaterStudyBanner } from "../components/RaterStudyBanner";
import { WorkQueueTable } from "../components/WorkQueueTable";
import { useEvaluationMeta, useWorkQueuePage } from "../hooks/useEvaluation";
import { useRaterSession } from "../hooks/useRaterSession";

/**
 * The rater's home: one queue of everything assigned to them, still to rate first, each row named
 * by a plain task type. No hypothesis or condition appears, so nothing unblinds the study.
 */
export function RaterLandingPage() {
  const { session, isHydrated } = useRaterSession();
  const meta = useEvaluationMeta();
  const queue = useWorkQueuePage(session?.rater_id, null);
  const data = queue.query.data;

  return (
    <ListPage
      header={
        <div className="flex shrink-0 flex-col gap-4">
          <RaterStudyBanner meta={meta.data} />
          <PageHeader
            title="Review revision notes"
            lede={
              data
                ? `${data.total - data.to_rate} of ${data.total} completed. Each takes about 5–10 minutes; your ratings stay anonymous.`
                : "Everything assigned to you, in one queue. Your ratings stay anonymous."
            }
            action={<NextItemLink queue={data} label="Continue next item" />}
          />
        </div>
      }
    >
      {!isHydrated ? null : session ? (
        <WorkQueueTable queue={queue} empty="Nothing is ready for review yet. Items appear once a researcher assigns work to you." />
      ) : (
        <p className="text-sm text-muted-foreground">Sign in with your rater account to review revision notes.</p>
      )}
    </ListPage>
  );
}
