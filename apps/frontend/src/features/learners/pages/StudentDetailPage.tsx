import { useQuery } from "@tanstack/react-query";

import { useTeachingWorkspace } from "@/features/teaching-workspace/context/TeachingWorkspaceContext";
import { PageHeader } from "@/shared/components/layouts/PageHeader";
import { TabBar } from "@/shared/components/ui/TabBar";
import { WorkspacePage } from "@/shared/components/workspace/WorkspacePage";

import { LearnerDetails } from "../components/LearnerDetails";
import { LearnerLessons, LearnerProgress } from "../components/LearnerResults";
import { LearnersPanel } from "../components/LearnersPanel";
import { useLearnerResults } from "../hooks/useLearnerResults";
import { classLearnersQuery } from "../lib/classLearnersQuery";
import { learnerRecordQuery } from "../lib/learnerRecordQuery";

export const LEARNER_TABS = [
  { tab: "lessons", label: "Lessons" },
  { tab: "progress", label: "Progress" },
  { tab: "details", label: "Details" },
] as const;

export type LearnerTab = (typeof LEARNER_TABS)[number]["tab"];

/** ``/app/learners/:id/:tab``: one learner in the open class, their lessons, progress and record a tab each. */
export function LearnerDetailPage({ learnerId, tab }: { learnerId: string; tab: LearnerTab }) {
  const { currentWorkspace } = useTeachingWorkspace();
  const inClass = useQuery(classLearnersQuery(currentWorkspace?.id ?? "")).data?.learners.find(
    (learner) => learner.student_id === learnerId,
  );
  const record = useQuery(learnerRecordQuery(learnerId));
  const learner = record.data;

  return (
    <WorkspacePage panel={<LearnersPanel notesToReview={inClass?.notes_to_review ?? 0} whose={inClass?.full_name ?? ""} />}>
      <div className="flex flex-col gap-6">
        <PageHeader
          title={learner?.full_name ?? inClass?.full_name ?? "Learner"}
          lede={learner ? [learner.class_name ?? learner.grade, currentWorkspace?.subject_name].filter(Boolean).join(" · ") : undefined}
        />
        <TabBar
          label="Learner"
          tabs={LEARNER_TABS.map((each) => ({ href: `/app/learners/${learnerId}/${each.tab}`, label: each.label, active: each.tab === tab }))}
        />
        {record.isError ? <p className="text-sm text-destructive">The learner did not load. Refresh to try again.</p> : null}
        {tab === "details" ? (learner ? <LearnerDetails learner={learner} /> : null) : <LearnerResultsTab learnerId={learnerId} tab={tab} />}
      </div>
    </WorkspacePage>
  );
}

function LearnerResultsTab({ learnerId, tab }: { learnerId: string; tab: "lessons" | "progress" }) {
  const results = useLearnerResults(learnerId);
  if (results.isError) return <p className="text-sm text-muted-foreground">Results are not available for this learner in this class.</p>;
  if (!results.data) return null;
  return tab === "lessons" ? <LearnerLessons lessons={results.data.lessons} /> : <LearnerProgress results={results.data} />;
}
