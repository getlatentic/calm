import { LessonStages } from "@/features/student/components/LessonStages";
import { BackLink, Eyebrow, MutedText, PageHeading, PageMain, Title } from "@/features/student/components/PageParts";
import { useStudentAuth } from "@/features/student/context/StudentContext";
import { useStudentSyllabus } from "@/features/student/hooks/useStudentSyllabus";
import { useStudentWorkspace } from "@/features/student/hooks/useStudentWorkspace";
import { findLesson, type LessonPageView, resolveLessonPage } from "@/features/student/lib/lessonPageView";
import { ContentSkeleton } from "@/shared/components/loading/LoadingSkeletons";
import { assertNever } from "@/shared/lib/assertNever";

function LessonBody({ view }: { view: LessonPageView }) {
  switch (view.kind) {
    case "lesson":
      return (
        <>
          <PageHeading>
            <Eyebrow>{view.eyebrow}</Eyebrow>
            <Title>{view.title}</Title>
          </PageHeading>
          <LessonStages stages={view.stages} />
        </>
      );
    case "loading":
      return <ContentSkeleton label="Loading lesson" />;
    case "missing":
      return <MutedText>This lesson isn&rsquo;t in your syllabus.</MutedText>;
    default:
      return assertNever(view);
  }
}

/**
 * One lesson's page for a student: the lesson's learning journey as three stages
 * — take the assessment, the end-of-assessment survey, then read the personalised
 * revision note once the teacher approves it. Opened from the syllabus on the home.
 */
export function StudentLessonPage({
  planVersionId,
}: {
  planVersionId: string;
}) {
  const { studentId } = useStudentAuth();
  const { packs } = useStudentWorkspace(studentId);
  const { subjects, lessonsQuery } = useStudentSyllabus(studentId, packs);
  const view = resolveLessonPage(findLesson(subjects, planVersionId), lessonsQuery.isLoading);

  return (
    <PageMain>
      <BackLink href="/learn">← All my lessons</BackLink>
      <LessonBody view={view} />
    </PageMain>
  );
}
