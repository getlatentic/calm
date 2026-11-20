import { useQuery } from "@tanstack/react-query";

import { useTeachingWorkspace } from "@/features/teaching-workspace/context/TeachingWorkspaceContext";
import { TabBar } from "@/shared/components/ui/TabBar";
import { WorkspacePage } from "@/shared/components/workspace/WorkspacePage";

import { LearnerDetails } from "../components/LearnerDetails";
import { LearnerHeader } from "../components/LearnerHeader";
import { LearnerOverview } from "../components/LearnerOverview";
import { LearnerLessons } from "../components/LearnerResults";
import { LearnersPanel } from "../components/LearnersPanel";
import { useLearnerResults } from "../hooks/useLearnerResults";
import { classLearnersQuery } from "../lib/classLearnersQuery";
import { learnerOverview } from "../lib/learnerOverview";
import { learnerRecordQuery } from "../lib/learnerRecordQuery";

export const LEARNER_TABS = [
  { tab: "overview", label: "Overview" },
  { tab: "lessons", label: "Lessons" },
  { tab: "details", label: "Details" },
] as const;

export type LearnerTab = (typeof LEARNER_TABS)[number]["tab"];

/** ``/app/learners/:id/:tab``: one learner in the open class: where they stand, their lessons, their record. */
export function LearnerDetailPage({ learnerId, tab }: { learnerId: string; tab: LearnerTab }) {
  const { currentWorkspace } = useTeachingWorkspace();
  const inClass = useQuery(classLearnersQuery(currentWorkspace?.id ?? "")).data?.learners.find(
    (learner) => learner.student_id === learnerId,
  );
  const record = useQuery(learnerRecordQuery(learnerId));
  const learner = record.data;
  const name = learner?.full_name ?? inClass?.full_name ?? "Learner";
  const line = learner
    ? [learner.class_name ?? learner.grade, currentWorkspace?.subject_name, learner.sign_in_id ? `Student ID ${learner.sign_in_id}` : null]
        .filter(Boolean)
        .join(" · ")
    : undefined;

  return (
    <WorkspacePage panel={<LearnersPanel notesToReview={inClass?.notes_to_review ?? 0} whose={inClass?.full_name ?? ""} />}>
      <div className="flex flex-col gap-6">
        <LearnerHeader name={name} line={line} band={inClass?.last_test?.band ?? null} />
        <TabBar
          label="Learner"
          tabs={LEARNER_TABS.map((each) => ({ href: `/app/learners/${learnerId}/${each.tab}`, label: each.label, active: each.tab === tab }))}
        />
        {record.isError ? <p className="text-sm text-destructive">The learner did not load. Refresh to try again.</p> : null}
        {tab === "details" ? (
          learner ? <LearnerDetails learner={learner} /> : null
        ) : (
          <LearnerResultsTab learnerId={learnerId} tab={tab} firstName={name.split(/\s+/)[0]} />
        )}
      </div>
    </WorkspacePage>
  );
}

function LearnerResultsTab({ learnerId, tab, firstName }: { learnerId: string; tab: "overview" | "lessons"; firstName: string }) {
  const results = useLearnerResults(learnerId);
  if (results.isError) return <p className="text-sm text-muted-foreground">Results are not available for this learner in this class.</p>;
  if (!results.data) return null;
  if (tab === "lessons") return <LearnerLessons lessons={results.data.lessons} />;
  return <LearnerOverview overview={learnerOverview(results.data)} studentId={learnerId} firstName={firstName} />;
}
