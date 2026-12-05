import type { RouteObject } from "react-router";

import { Navigate, useParams } from "react-router";

import { MaterialChatPage } from "@/features/agent-chat/pages/MaterialChatPage";
import { PlanChatPage } from "@/features/agent-chat/pages/PlanChatPage";
import { LessonEvidencePage } from "@/features/class-evidence/pages/LessonEvidencePage";
import { LessonLearnerEvidencePage } from "@/features/class-evidence/pages/LessonLearnerEvidencePage";
import { ClassHomePage } from "@/features/class-home/pages/ClassHomePage";
import { ClassLandingPage } from "@/features/class-landing/pages/ClassLandingPage";
import { ClassSetupPage } from "@/features/class-setup/ClassSetupPage";
import ManualClassworkEntryPage from "@/features/classwork/pages/ManualClassworkEntryPage";
import { ContentReviewPage } from "@/features/content/pages/ContentReviewPage";
import DiagnosticReviewPage from "@/features/diagnostic-review/pages/DiagnosticReviewPage";
import { useExperimentSummary } from "@/features/experiments/hooks/useExperiments";
import { TeacherExperimentPlanReviewPage } from "@/features/experiments/pages/TeacherExperimentPlanReviewPage";
import { TeacherExperimentPlansPage } from "@/features/experiments/pages/TeacherExperimentPlansPage";
import { TeacherLessonPrepPage } from "@/features/experiments/pages/TeacherLessonPrepPage";
import { SignInCardsPage } from "@/features/learners/pages/SignInCardsPage";
import { LEARNER_TABS, LearnerDetailPage, type LearnerTab } from "@/features/learners/pages/StudentDetailPage";
import { LearnerListPage } from "@/features/learners/pages/StudentListPage";
import { LessonChatPage } from "@/features/lesson-chat/pages/LessonChatPage";
import { LessonHomePage } from "@/features/lesson-home/pages/LessonHomePage";
import { ReuseLessonNotePage } from "@/features/lesson-home/pages/ReuseLessonNotePage";
import { makePlanPath, writePlanPath } from "@/features/lesson-plan/lib/planPaths";
import { ImportPlanPage } from "@/features/lesson-plan/pages/ImportPlanPage";
import { MakePlanPage } from "@/features/lesson-plan/pages/MakePlanPage";
import ManualPlanEntryPage from "@/features/lesson-plan/pages/ManualPlanEntryPage";
import { PlanPage } from "@/features/lesson-plan/pages/PlanPage";
import { ReuseLessonPlanPage } from "@/features/lesson-plan/pages/ReuseLessonPlanPage";
import { ReusePlanPage } from "@/features/lesson-plan/pages/ReusePlanPage";
import LessonPreviewPage from "@/features/pack-review/pages/LessonPreviewPage";
import PackReviewQueuePage from "@/features/pack-review/pages/PackReviewQueuePage";
import OnBehalfEntryPage from "@/features/responses/pages/OnBehalfEntryPage";
import { AccountPage } from "@/features/settings/AccountPage";
import { PreferencesPage } from "@/features/settings/PreferencesPage";
import { SettingsLayout } from "@/features/settings/SettingsLayout";
import TeacherTodoPage from "@/features/teaching-workspace/pages/TeacherTodoPage";
import { WORKSPACE_TABS, WorkspaceSettingsPage, type WorkspaceTab } from "@/features/workspaces/WorkspaceSettingsPage";
import { ContentSkeleton } from "@/shared/components/loading/LoadingSkeletons";

import { LessonPlanEntryRedirect, LessonPlanPathRedirect, NavigateWithSearch } from "./redirects";
import { TeacherLessonPreviewListRoute } from "./TeacherLessonPreviewListRoute";
import { TeacherSyllabusRoute } from "./TeacherSyllabusRoute";

function ExperimentPlanRoute({ review }: { review?: boolean }) {
  const { experimentId = "" } = useParams();
  return review ? (
    <TeacherExperimentPlanReviewPage experimentId={experimentId} />
  ) : (
    <TeacherLessonPrepPage experimentId={experimentId} />
  );
}

function WorkspaceSettingsRoute() {
  const { workspaceId = "", tab = "members" } = useParams();
  const known = WORKSPACE_TABS.some((each) => each.tab === tab);
  const openTab = (known ? tab : "members") as WorkspaceTab;
  return <WorkspaceSettingsPage tab={openTab} workspaceId={workspaceId} />;
}

function LearnerDetailRoute() {
  const { learnerId = "", tab = "overview" } = useParams();
  // Progress was a tab of its own; the overview holds it now.
  const known = LEARNER_TABS.some((each) => each.tab === tab);
  const openTab = (known ? tab : "overview") as LearnerTab;
  return <LearnerDetailPage learnerId={learnerId} tab={openTab} />;
}

function LessonHomeRoute() {
  const { lessonPeriodId = "" } = useParams();
  return <LessonHomePage lessonPeriodId={lessonPeriodId} />;
}

function ReuseLessonPlanRoute() {
  const { lessonPeriodId = "" } = useParams();
  return <ReuseLessonPlanPage lessonPeriodId={lessonPeriodId} />;
}

function ReuseLessonNoteRoute() {
  const { lessonPeriodId = "" } = useParams();
  return <ReuseLessonNotePage lessonPeriodId={lessonPeriodId} />;
}

function LessonEvidenceRoute() {
  const { lessonPeriodId = "" } = useParams();
  return <LessonEvidencePage lessonPeriodId={lessonPeriodId} />;
}

function LessonLearnerEvidenceRoute() {
  const { lessonPeriodId = "", studentId = "" } = useParams();
  return <LessonLearnerEvidencePage lessonPeriodId={lessonPeriodId} studentId={studentId} />;
}

function LessonPlanEditRoute() {
  const { planId = "" } = useParams();
  return <PlanPage planId={planId} />;
}

function PlanChatRoute() {
  const { lessonPeriodId = "" } = useParams();
  return <PlanChatPage lessonPeriodId={lessonPeriodId} />;
}

function MaterialChatRoute() {
  const { lessonPeriodId = "", type = "" } = useParams();
  return <MaterialChatPage lessonPeriodId={lessonPeriodId} type={type} />;
}

function LessonChatsRoute() {
  const { lessonPeriodId = "", chatId } = useParams();
  const openChatId = chatId ?? null;
  return <LessonChatPage chatId={openChatId} lessonId={lessonPeriodId} />;
}

function MakePlanRoute() {
  const { lessonPeriodId = "" } = useParams();
  return <MakePlanPage lessonPeriodId={lessonPeriodId} />;
}

function ImportPlanRoute() {
  const { lessonPeriodId = "" } = useParams();
  return <ImportPlanPage lessonPeriodId={lessonPeriodId} />;
}

function WritePlanRoute() {
  const { lessonPeriodId = "" } = useParams();
  return <ManualPlanEntryPage initialSessionId={lessonPeriodId} />;
}

function ExperimentManualPlanRoute() {
  const { experimentId = "" } = useParams();
  const experiment = useExperimentSummary(experimentId);
  const lessonId = experiment.data?.lesson_period_id ?? "";
  if (!lessonId) {
    return <ContentSkeleton className="p-6" label="Loading lesson" />;
  }
  return (
    <ManualPlanEntryPage
      experimentId={experimentId}
      initialSessionId={lessonId}
    />
  );
}

function ExperimentReusePlanRoute() {
  const { experimentId = "" } = useParams();
  return <ReusePlanPage experimentId={experimentId} />;
}

function ExperimentManualClassworkRoute() {
  const { experimentId = "" } = useParams();
  const experiment = useExperimentSummary(experimentId);
  const planVersionId = experiment.data?.plan_version_id ?? "";
  if (!planVersionId) {
    return <ContentSkeleton className="p-6" label="Loading lesson" />;
  }
  return (
    <ManualClassworkEntryPage
      experimentId={experimentId}
      planVersionId={planVersionId}
    />
  );
}

function ExperimentOnBehalfResponsesRoute() {
  const { experimentId = "" } = useParams();
  const experiment = useExperimentSummary(experimentId);
  const planVersionId = experiment.data?.plan_version_id ?? "";
  if (!planVersionId) {
    return <ContentSkeleton className="p-6" label="Loading lesson" />;
  }
  return (
    <OnBehalfEntryPage
      experimentId={experimentId}
      planVersionId={planVersionId}
    />
  );
}

function LessonPreviewDetailRoute() {
  const { artefactId = "" } = useParams();
  return <LessonPreviewPage artefactId={artefactId} />;
}

function DiagnosticReviewRoute() {
  const { planVersionId = "" } = useParams();
  return <DiagnosticReviewPage planVersionId={planVersionId} />;
}

function ContentReviewRoute({
  contentParam = "contentId",
}: {
  contentParam?: string;
}) {
  const params = useParams();
  const contentId = params[contentParam] ?? "";
  return <ContentReviewPage contentId={contentId} />;
}

/** `/app/*` children (spliced into the research route table). */
export const teacherRoutes: RouteObject[] = [
  { path: "setup", element: <ClassSetupPage /> },
  { path: "to-do", element: <TeacherTodoPage /> },
  {
    path: "experiment-plans",
    element: <TeacherExperimentPlansPage view="to-prepare" />,
  },
  {
    path: "experiment-plans/all",
    element: <TeacherExperimentPlansPage view="all" />,
  },
  {
    path: "experiment-plans/:experimentId",
    element: <ExperimentPlanRoute />,
  },
  {
    path: "experiment-plans/:experimentId/plan",
    element: <ExperimentPlanRoute review />,
  },
  {
    path: "experiment-plans/:experimentId/manual",
    element: <ExperimentManualPlanRoute />,
  },
  {
    path: "experiment-plans/:experimentId/reuse",
    element: <ExperimentReusePlanRoute />,
  },
  {
    path: "experiment-plans/:experimentId/classwork",
    element: <ExperimentManualClassworkRoute />,
  },
  {
    path: "experiment-plans/:experimentId/responses",
    element: <ExperimentOnBehalfResponsesRoute />,
  },
  {
    path: "settings",
    element: <SettingsLayout />,
    children: [
      { index: true, element: <Navigate replace to="account" /> },
      { path: "account", element: <AccountPage /> },
      { path: "preferences", element: <PreferencesPage /> },
      { path: "workspaces/:workspaceId", element: <WorkspaceSettingsRoute /> },
      { path: "workspaces/:workspaceId/:tab", element: <WorkspaceSettingsRoute /> },
    ],
  },
  { path: "learners", element: <LearnerListPage /> },
  { path: "learners/new", element: <Navigate replace to="/app/learners" /> },
  { path: "learners/sign-in-cards", element: <SignInCardsPage /> },
  { path: "learners/:learnerId", element: <LearnerDetailRoute /> },
  { path: "learners/:learnerId/:tab", element: <LearnerDetailRoute /> },
  { path: "home", element: <ClassHomePage /> },
  { path: "lessons", element: <ClassLandingPage /> },
  { path: "lessons/:lessonPeriodId", element: <LessonHomeRoute /> },
  {
    path: "lessons/:lessonPeriodId/evidence",
    element: <LessonEvidenceRoute />,
  },
  {
    path: "lessons/:lessonPeriodId/evidence/:studentId",
    element: <LessonLearnerEvidenceRoute />,
  },
  { path: "lessons/:lessonPeriodId/reuse-plan", element: <ReuseLessonPlanRoute /> },
  { path: "lessons/:lessonPeriodId/reuse-note", element: <ReuseLessonNoteRoute /> },
  { path: "lessons/:lessonPeriodId/chat", element: <PlanChatRoute /> },
  { path: "lessons/:lessonPeriodId/chat/:type", element: <MaterialChatRoute /> },
  { path: "lessons/:lessonPeriodId/chats", element: <LessonChatsRoute /> },
  { path: "lessons/:lessonPeriodId/chats/:chatId", element: <LessonChatsRoute /> },
  { path: "lessons/:lessonPeriodId/plan/new", element: <MakePlanRoute /> },
  { path: "lessons/:lessonPeriodId/plan/import", element: <ImportPlanRoute /> },
  { path: "lessons/:lessonPeriodId/plan/write", element: <WritePlanRoute /> },
  { path: "lesson-plan", element: <LessonPlanEntryRedirect to={makePlanPath} /> },
  { path: "lesson-plan/new", element: <LessonPlanEntryRedirect to={makePlanPath} /> },
  { path: "lesson-plan/manual", element: <LessonPlanEntryRedirect to={writePlanPath} /> },
  { path: "lesson-plan/manual/:sessionId", element: <LessonPlanPathRedirect to={writePlanPath} /> },
  { path: "lesson-plan/:planId", element: <LessonPlanEditRoute /> },
  {
    path: "lesson-preview",
    element: <TeacherLessonPreviewListRoute />,
  },
  {
    path: "lesson-preview/:artefactId",
    element: <LessonPreviewDetailRoute />,
  },
  { path: "pack-reviews", element: <PackReviewQueuePage /> },
  {
    path: "pack-reviews/:artefactId",
    element: <ContentReviewRoute contentParam="artefactId" />,
  },
  {
    path: "pack-runner",
    element: <NavigateWithSearch to="/app/lesson-preview" />,
  },
  {
    path: "diagnostics/:planVersionId",
    element: <DiagnosticReviewRoute />,
  },
  { path: "content/:contentId", element: <ContentReviewRoute /> },
  { path: "syllabus", element: <TeacherSyllabusRoute /> },
];
