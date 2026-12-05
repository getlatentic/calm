import type { ReactElement } from "react";

import { ErrorMessage } from "@/shared/components/ui/ErrorMessage";
import { TabBar } from "@/shared/components/ui/TabBar";
import { WorkspacePage } from "@/shared/components/workspace/WorkspacePage";
import { assertNever } from "@/shared/lib/assertNever";

import type { LearnerProfile } from "../types";

import { LearnerDetails } from "../components/LearnerDetails";
import { LearnerHeader } from "../components/LearnerHeader";
import { LearnerOverview } from "../components/LearnerOverview";
import { Notice, PageStack } from "../components/LearnerParts";
import { LearnerLessons } from "../components/LearnerResults";
import { LearnersPanel } from "../components/LearnersPanel";
import { useLearnerResults } from "../hooks/useLearnerResults";
import { useOpenLearner } from "../hooks/useOpenLearner";
import { firstNameOf, learnerTabLinks } from "../lib/learnerPage";
import { resolveLearnerResultsView, type ResultsTab } from "../lib/learnerResultsView";

export const LEARNER_TABS = [
  { tab: "overview", label: "Overview" },
  { tab: "lessons", label: "Lessons" },
  { tab: "details", label: "Details" },
] as const;

export type LearnerTab = (typeof LEARNER_TABS)[number]["tab"];

function LearnerResultsTab({
  learnerId,
  tab,
  firstName,
}: {
  firstName: string;
  learnerId: string;
  tab: ResultsTab;
}): null | ReactElement {
  const results = useLearnerResults(learnerId);
  const view = resolveLearnerResultsView({ tab, isError: results.isError, results: results.data });
  switch (view.kind) {
    case "lessons":
      return <LearnerLessons lessons={view.lessons} />;
    case "loading":
      return null;
    case "overview":
      return <LearnerOverview firstName={firstName} overview={view.overview} studentId={learnerId} />;
    case "unavailable":
      return <Notice>Results are not available for this learner in this class.</Notice>;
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
  firstName: string;
  learner: LearnerProfile | undefined;
  learnerId: string;
  tab: LearnerTab;
}): null | ReactElement {
  switch (tab) {
    case "details":
      return learner ? <LearnerDetails learner={learner} /> : null;
    case "lessons":
    case "overview":
      return <LearnerResultsTab firstName={firstName} learnerId={learnerId} tab={tab} />;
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
        <LearnerHeader band={band} line={line} name={name} />
        <TabBar label="Learner" tabs={tabLinks} />
        {isError && <ErrorMessage>The learner did not load. Refresh to try again.</ErrorMessage>}
        <LearnerTabContent firstName={firstNameOf(name)} learner={learner} learnerId={learnerId} tab={tab} />
      </PageStack>
    </WorkspacePage>
  );
}
