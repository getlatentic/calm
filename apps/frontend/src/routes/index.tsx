import type { RouteObject } from "react-router";

import { Navigate, Outlet, useParams } from "react-router";

import { AdminHomePage } from "@/features/admin/AdminHomePage";
import { AppHome } from "@/features/home/pages/AppHome";
import HomePage from "@/features/home/pages/HomePage";
import SignInDonePage from "@/features/home/pages/SignInDonePage";
import SignInPage from "@/features/home/pages/SignInPage";
import { SelfStudyHomePage } from "@/features/self-study/pages/SelfStudyHomePage";
import { SelfStudySessionPage } from "@/features/self-study/pages/SelfStudySessionPage";
import { LOOK_AWAY_TEST, TRY_HOME } from "@/features/self-study/paths";
import { LookAwayTestPage } from "@/features/self-study/research/LookAwayTestPage";
import LearnerSignInPage from "@/features/student/pages/LearnerSignInPage";
import StudyPage from "@/features/study/pages/StudyPage";
import StudyStoryPage from "@/features/study/pages/StudyStoryPage";
import InvitePage from "@/features/workspaces/InvitePage";

import { ChatRoute } from "./ChatRoute";
import {
  LegacyExperimentRedirect,
  LegacyLessonPlanRedirect,
  LegacySchoolSetupRedirect,
  MovedTo,
  NavigateWithSearch,
  NotFoundRoute,
} from "./redirects";
import { adminRoutes, learnRoutes, researchRoutes } from "./research-routes";
import { RootLayout } from "./RootLayout";
import { RouteErrorPage } from "./RouteErrorPage";
import { ResearchShell } from "./shell/ResearchShell";
import { teacherRoutes } from "./teacher-routes";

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

/** Old prefix, new prefix: the teaching, admin and learner areas left /research. */
const MOVED: [string, string][] = [
  ["/research/teacher", "/app"],
  ["/research/student", "/learn"],
  ["/research/setup/users", "/admin/users"],
  ["/research/setup", "/admin/schools"],
  ["/research/learners", "/admin/learners"],
  ["/research/ops", "/admin/ops"],
];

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
      // The chat Home, for anyone: a visitor with the link gets a class and its Home, kept in their browser.
      { path: "/app/chat", element: <ChatRoute /> },
      { path: "/teach", element: <NavigateWithSearch to="/app/chat" /> },
      { path: "/invites/:token", element: <InvitePage /> },
      { path: "/study", element: <StudyPage /> },
      { path: "/study/stories/:experimentId", element: <StudyStoryRoute /> },
      // Public self-study: anyone with the link studies the published lessons as a guest.
      { path: TRY_HOME, element: <SelfStudyHomePage /> },
      { path: LOOK_AWAY_TEST, element: <LookAwayTestPage /> },
      { path: `${TRY_HOME}/:sessionId`, element: <SelfStudySessionPage /> },
      { path: "/lesson-plan", element: <NavigateWithSearch to="/app/lesson-plan" /> },
      {
        path: "/lesson-plan/new",
        element: <NavigateWithSearch to="/app/lesson-plan/new" />,
      },
      { path: "/lesson-plan/:planId", element: <LegacyLessonPlanRedirect /> },
      // Legacy URL space — server `redirect()` pages under Next.
      { path: "/experiments", element: <Navigate replace to="/research" /> },
      { path: "/experiments/new", element: <Navigate replace to="/research/experiments/new" /> },
      { path: "/experiments/setup", element: <Navigate replace to="/admin/schools" /> },
      { path: "/experiments/setup/:schoolId", element: <LegacySchoolSetupRedirect /> },
      { path: "/experiments/:experimentId", element: <LegacyExperimentRedirect /> },
      { path: "/learners", element: <Navigate replace to="/admin/learners" /> },
      { path: "/pack-runner", element: <NavigateWithSearch to="/experiments" /> },
      {
        path: "/app",
        element: <ResearchLayout />,
        children: [{ index: true, element: <AppHome /> }, ...teacherRoutes],
      },
      {
        path: "/admin",
        element: <ResearchLayout />,
        children: [{ index: true, element: <AdminHomePage /> }, ...adminRoutes],
      },
      {
        path: "/learn",
        element: <ResearchLayout />,
        children: learnRoutes,
      },
      // Addresses from before the move out of /research.
      ...MOVED.map(([from, to]) => ({ path: `${from}/*`, element: <MovedTo from={from} to={to} /> })),
      ...MOVED.map(([from, to]) => ({ path: from, element: <MovedTo from={from} to={to} /> })),
      {
        path: "/research",
        element: <ResearchLayout />,
        children: researchRoutes,
      },
      { path: "*", element: <NotFoundRoute /> },
    ],
  },
];
