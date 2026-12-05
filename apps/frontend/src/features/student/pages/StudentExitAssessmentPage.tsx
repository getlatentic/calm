import { Link, useSearchParams } from "@/shared/router";

import { Button, buttonVariants } from "@/shared/components/ui/button";

import { AssessmentEyebrow, AssessmentHeader, AssessmentMain, AssessmentSection, Panel, PanelNote, PanelText, PanelTitle, PrimaryNote, SignedOutMain, SurveyStack } from "@/features/student/components/ExitAssessmentParts";
import { LeadText, MutedText, Title } from "@/features/student/components/PageParts";
import { ExitAssessmentLessonPicker } from "@/features/student/components/ExitAssessmentLessonPicker";
import { ExitAssessmentObjectiveCard } from "@/features/student/components/ExitAssessmentObjectiveCard";
import { ExitAssessmentQuestionList } from "@/features/student/components/ExitAssessmentQuestionList";
import { ExitAssessmentSessionCard } from "@/features/student/components/ExitAssessmentSessionCard";
import { ExitAssessmentSubmittedPanel } from "@/features/student/components/ExitAssessmentResult";
import { useStudentAuth } from "@/features/student/context/StudentContext";
import { useExitAssessmentScreen } from "@/features/student/hooks/useExitAssessmentScreen";
import { ContentSkeleton } from "@/shared/components/loading/LoadingSkeletons";

function ExitAssessmentSignedOut() {
  return (
    <SignedOutMain>
      <Title>Exit assessment</Title>
      <LeadText>Please sign in to continue.</LeadText>
      <Link href="/learn" className={buttonVariants()}>Go to sign in</Link>
    </SignedOutMain>
  );
}

type Exam = ReturnType<typeof useExitAssessmentScreen>;

/** Screen 1, the test: one flat numbered list, objective tags stay backend metadata. Submitting grades the answers server-side; the survey only appears after, so it can't colour the test. */
function QuestionsScreen({ exam }: { exam: Exam }) {
  return (
    <>
      <ExitAssessmentQuestionList
        objectives={exam.objectives}
        itemOffsets={exam.itemOffsets}
        form={exam.form}
      />
      <Button onClick={() => exam.submit()} disabled={exam.isSubmitting}>
        {exam.view.submitLabel}
      </Button>
    </>
  );
}

/** Screen 2, the post-class survey, grouped per objective. */
function SurveyScreen({ exam }: { exam: Exam }) {
  return (
    <SurveyStack>
      <Panel>
        <PanelTitle>Your answers are in! ✅</PanelTitle>
        <PanelNote>
          One last thing — tell us how the lesson felt. There are no right or
          wrong answers here.
        </PanelNote>
      </Panel>
      {exam.numbered.map(({ objective, index, number }) => (
        <ExitAssessmentObjectiveCard
          key={objective.lesson_objective_id}
          objective={objective}
          objectiveNumber={number}
          surveyIndex={index}
          form={exam.form}
        />
      ))}
      <ExitAssessmentSessionCard form={exam.form} />
      <Button
        onClick={() => exam.submitSurvey()}
        disabled={exam.view.surveyDisabled}
      >
        {exam.view.surveyLabel}
      </Button>
      {exam.view.showSurveyHint && <MutedText>Answer every question to send your survey.</MutedText>}
    </SurveyStack>
  );
}

/** What the assessment shows once a lesson is chosen. Screen 3, the confirmation, replaces the questions on submit. */
function AssessScreens({ exam }: { exam: Exam }) {
  return (
    <AssessmentSection>
      {exam.view.showLoading && <ContentSkeleton label="Loading questions" />}

      {exam.view.showNotReleased && (
        <Panel>
          <PanelText>Your teacher hasn&apos;t released this assessment yet.</PanelText>
          <PanelNote>Check back once they&apos;ve sent it to your class.</PanelNote>
        </Panel>
      )}

      {exam.view.showNoItems && (
        <Panel>
          <PanelText>Your teacher hasn&apos;t sent this lesson&apos;s test yet.</PanelText>
          <PanelNote>Check back once they&apos;ve sent it to your class.</PanelNote>
        </Panel>
      )}

      {exam.view.showQuestions && <QuestionsScreen exam={exam} />}

      {exam.view.showSurvey && <SurveyScreen exam={exam} />}

      {exam.view.showDone && (
        <ExitAssessmentSubmittedPanel
          objectives={exam.objectives}
          answeredByObjective={exam.answeredByObjective}
          alreadySubmitted={exam.alreadySubmitted}
        />
      )}
      {exam.view.showError && <PrimaryNote>Something went wrong. Please try again.</PrimaryNote>}
    </AssessmentSection>
  );
}

/**
 * Student-facing MCQ exit assessment: pick the finished lesson, answer the
 * objective-tagged multiple-choice items + a confidence/difficulty survey, then
 * submit (graded server-side into the objective-indexed diagnostic). Submitting
 * triggers the backend to build a personalised pack, held for teacher approval.
 */
export default function StudentExitAssessmentPage() {
  const { student } = useStudentAuth();
  const searchParams = useSearchParams();
  const preselectedLesson = searchParams.get("plan_version_id");
  const exam = useExitAssessmentScreen(student?.student_id ?? null, preselectedLesson);

  if (!student) return <ExitAssessmentSignedOut />;

  return (
    <AssessmentMain>
      <AssessmentHeader>
        <AssessmentEyebrow>Post-class check</AssessmentEyebrow>
        <Title>Exit assessment &amp; survey</Title>
        <LeadText>
          {student.full_name} · {student.grade}
        </LeadText>
      </AssessmentHeader>

      {exam.view.showLessonPicker && (
        <ExitAssessmentLessonPicker
          lessons={exam.lessons}
          isLoading={exam.lessonsQuery.isLoading}
          onSelect={exam.selectLesson}
        />
      )}

      {exam.view.showAssess && <AssessScreens exam={exam} />}
    </AssessmentMain>
  );
}
