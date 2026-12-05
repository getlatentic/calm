import { ContentSkeleton } from "@/shared/components/loading/LoadingSkeletons";
import { ErrorText } from "@/shared/components/ui/Text";
import { WorkspacePage } from "@/shared/components/workspace/WorkspacePage";

import { HomeSection } from "../components/HomeSections";
import { LessonHeader, LessonLayout } from "../components/LessonLayout";
import { LessonPanel } from "../components/LessonPanel";
import { StartOver } from "../components/StartOver";
import { useLessonHome } from "../hooks/useLessonHome";
import { waitingOn } from "../lib/lessonHome";

/** A lesson: its plan, the materials made from it, and the learners' evidence and notes. */
export function LessonHomePage({ lessonPeriodId }: { lessonPeriodId: string }) {
  const home = useLessonHome(lessonPeriodId);
  const waiting = waitingOn([
    home.rows.plan,
    ...home.rows.materials,
    ...home.rows.learners,
  ]);

  const title = home.lesson?.title ?? "Lesson";
  const isLoaded = !home.isLoading;

  return (
    <WorkspacePage
      panel={
        <LessonPanel
          lessonPeriodId={lessonPeriodId}
          planVersionId={home.planVersionId}
          waiting={waiting}
        />
      }
    >
      <LessonLayout>
        <LessonHeader title={title} week={home.lesson?.week} />
        {home.isError && <ErrorText>Couldn&apos;t load this lesson.</ErrorText>}
        {home.isLoading && <ContentSkeleton label="Loading lesson" />}
        {isLoaded && (
          <>
            <HomeSection title="Plan" rows={[home.rows.plan]} planVersionId={home.planVersionId} />
            <HomeSection title="Class materials" rows={home.rows.materials} planVersionId={home.planVersionId} />
            <HomeSection title="For each learner" rows={home.rows.learners} planVersionId={home.planVersionId} />
            <StartOver lessonPeriodId={lessonPeriodId} />
          </>
        )}
      </LessonLayout>
    </WorkspacePage>
  );
}
