import type { RouteObject } from "react-router";
import { Navigate, Outlet, useParams } from "react-router";

import HomePage from "@/features/home/pages/HomePage";
import SignInDonePage from "@/features/home/pages/SignInDonePage";
import SignInPage from "@/features/home/pages/SignInPage";
import LearnerSignInPage from "@/features/student/pages/LearnerSignInPage";
import InvitePage from "@/features/workspaces/InvitePage";
import StudyPage from "@/features/study/pages/StudyPage";
import StudyStoryPage from "@/features/study/pages/StudyStoryPage";
import { SelfStudyHomePage } from "@/features/self-study/pages/SelfStudyHomePage";
import { SelfStudySessionPage } from "@/features/self-study/pages/SelfStudySessionPage";
import { LOOK_AWAY_TEST, TRY_HOME } from "@/features/self-study/paths";
import { LookAwayTestPage } from "@/features/self-study/research/LookAwayTestPage";
import { ResearchShell } from "@/shared/components/layouts/ResearchShell";

import {
  LegacyExperimentRedirect,
  LegacyLessonPlanRedirect,
  LegacySchoolSetupRedirect,
  NavigateWithSearch,
  NotFoundRoute,
} from "./redirects";
import { researchRoutes } from "./research-routes";
import { RootLayout } from "./RootLayout";
import { RouteErrorPage } from "./RouteErrorPage";

function StudyStoryRoute() {
  const { experimentId = "" } = useParams();
  return <StudyStoryPage experimentId={experimentId} />;
}

function ResearchLayout() {
  return (
    <ResearchShell>
      <Outlet />
    </ResearchShell>
  );
}

/** Full route table — mirrors the deleted Next `src/app/` tree 1:1. */
export const routes: RouteObject[] = [
  {
    element: <RootLayout />,
    errorElement: <RouteErrorPage />,
    children: [
      { path: "/", element: <HomePage /> },
      { path: "/home", element: <HomePage /> },
      { path: "/sign-in", element: <SignInPage /> },
      { path: "/sign-in/done", element: <SignInDonePage /> },
      { path: "/student", element: <LearnerSignInPage /> },
      { path: "/invites/:token", element: <InvitePage /> },
      { path: "/study", element: <StudyPage /> },
      { path: "/study/stories/:experimentId", element: <StudyStoryRoute /> },
      // Public self-study: anyone with the link studies the published lessons as a guest.
      { path: TRY_HOME, element: <SelfStudyHomePage /> },
      { path: LOOK_AWAY_TEST, element: <LookAwayTestPage /> },
      { path: `${TRY_HOME}/:sessionId`, element: <SelfStudySessionPage /> },
      { path: "/lesson-plan", element: <NavigateWithSearch to="/research/teacher/lesson-plan" /> },
      {
        path: "/lesson-plan/new",
        element: <NavigateWithSearch to="/research/teacher/lesson-plan/new" />,
      },
      { path: "/lesson-plan/:planId", element: <LegacyLessonPlanRedirect /> },
      // Legacy URL space — server `redirect()` pages under Next.
      { path: "/experiments", element: <Navigate to="/research" replace /> },
      { path: "/experiments/new", element: <Navigate to="/research/experiments/new" replace /> },
      { path: "/experiments/setup", element: <Navigate to="/research/setup" replace /> },
      { path: "/experiments/setup/:schoolId", element: <LegacySchoolSetupRedirect /> },
      { path: "/experiments/:experimentId", element: <LegacyExperimentRedirect /> },
      { path: "/learners", element: <Navigate to="/research/learners" replace /> },
      { path: "/pack-runner", element: <NavigateWithSearch to="/experiments" /> },
      {
        path: "/research",
        element: <ResearchLayout />,
        children: researchRoutes,
      },
      { path: "*", element: <NotFoundRoute /> },
    ],
  },
];
