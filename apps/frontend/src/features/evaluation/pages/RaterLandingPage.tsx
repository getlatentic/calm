import { ListPage } from "@/shared/components/data-table/ListPage";
import { PageHeader } from "@/shared/components/layouts/PageHeader";

import { NextItemLink } from "../components/NextItemLink";
import { LandingHeader } from "../components/LandingHeader";
import { RaterStudyBanner } from "../components/RaterStudyBanner";
import { RaterQueueBody } from "../components/RaterQueueBody";
import { useEvaluationMeta, useWorkQueuePage } from "../hooks/useEvaluation";
import { useRaterSession } from "../hooks/useRaterSession";
import { landingLede } from "../services/queueLede";

/**
 * The rater's home: one queue of everything assigned to them, still to rate first, each row named
 * by a plain task type. No hypothesis or condition appears, so nothing unblinds the study.
 */
export function RaterLandingPage() {
  const { session, isHydrated } = useRaterSession();
  const meta = useEvaluationMeta();
  const queue = useWorkQueuePage(session?.rater_id, null);
  const {data} = queue.query;

  return (
    <ListPage
      header={
        <LandingHeader>
          <RaterStudyBanner meta={meta.data} />
          <PageHeader
            title="Review revision notes"
            lede={landingLede(data)}
            action={<NextItemLink queue={data} label="Continue next item" />}
          />
        </LandingHeader>
      }
    >
      <RaterQueueBody
        isHydrated={isHydrated}
        session={session}
        queue={queue}
        empty="Nothing is ready for review yet. Items appear once a researcher assigns work to you."
        signedOut="Sign in with your rater account to review revision notes."
      />
    </ListPage>
  );
}
