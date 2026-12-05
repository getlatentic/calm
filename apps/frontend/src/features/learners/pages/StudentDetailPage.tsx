import type { ReactElement } from "react";
import { assertNever } from "@/shared/lib/assertNever";
import { ErrorMessage } from "@/shared/components/ui/ErrorMessage";
import { TabBar } from "@/shared/components/ui/TabBar";
import { WorkspacePage } from "@/shared/components/workspace/WorkspacePage";

import { LearnerDetails } from "../components/LearnerDetails";
import { LearnerHeader } from "../components/LearnerHeader";
import { Notice, PageStack } from "../components/LearnerParts";
import { LearnerOverview } from "../components/LearnerOverview";
import { LearnerLessons } from "../components/LearnerResults";
import { LearnersPanel } from "../components/LearnersPanel";
import { useLearnerResults } from "../hooks/useLearnerResults";
import { useOpenLearner } from "../hooks/useOpenLearner";
import { firstNameOf, learnerTabLinks } from "../lib/learnerPage";
import { resolveLearnerResultsView, type ResultsTab } from "../lib/learnerResultsView";
import type { LearnerProfile } from "../types";

export const LEARNER_TABS = [
  { tab: "overview", label: "Overview" },
  { tab: "lessons", label: "Lessons" },
  { tab: "details", label: "Details" },
] as const;

export type LearnerTab = (typeof LEARNER_TABS)[number]["tab"];

function LearnerResultsTab({ learnerId, tab, firstName }: { learnerId: string; tab: ResultsTab; firstName: string }): ReactElement | null {
  const results = useLearnerResults(learnerId);
  const view = resolveLearnerResultsView({ tab, isError: results.isError, results: results.data });
  switch (view.kind) {
    case "unavailable":
      return <Notice>Results are not available for this learner in this class.</Notice>;
    case "loading":
      return null;
    case "lessons":
      return <LearnerLessons lessons={view.lessons} />;
    case "overview":
      return <LearnerOverview overview={view.overview} studentId={learnerId} firstName={firstName} />;
    default:
      return assertNever(view);
  }
}

function LearnerTabContent({
  learnerId,
  tab,
  learner,
  firstName,
}: {
  learnerId: string;
  tab: LearnerTab;
  learner: LearnerProfile | undefined;
  firstName: string;
}): ReactElement | null {
  switch (tab) {
    case "details":
      return learner ? <LearnerDetails learner={learner} /> : null;
    case "overview":
    case "lessons":
      return <LearnerResultsTab learnerId={learnerId} tab={tab} firstName={firstName} />;
    default:
      return assertNever(tab);
  }
}

/** ``/app/learners/:id/:tab``: one learner in the open class: where they stand, their lessons, their record. */
export function LearnerDetailPage({ learnerId, tab }: { learnerId: string; tab: LearnerTab }) {
  const { learner, isError, name, line, notesToReview, whose, band } = useOpenLearner(learnerId);
  const tabLinks = learnerTabLinks(learnerId, LEARNER_TABS, tab);

  return (
    <WorkspacePage panel={<LearnersPanel notesToReview={notesToReview} whose={whose} />}>
      <PageStack>
        <LearnerHeader name={name} line={line} band={band} />
        <TabBar label="Learner" tabs={tabLinks} />
        {isError && <ErrorMessage>The learner did not load. Refresh to try again.</ErrorMessage>}
        <LearnerTabContent learnerId={learnerId} tab={tab} learner={learner} firstName={firstNameOf(name)} />
      </PageStack>
    </WorkspacePage>
  );
}
