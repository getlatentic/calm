import type { RouteObject } from "react-router";
import { Navigate, Outlet } from "react-router";

import HomePage from "@/features/home/pages/HomePage";
import LessonPlanGeneratorPage from "@/features/lesson-plan/pages/LessonPlanGeneratorPage";
import ReplayPage from "@/features/replay/pages/ReplayPage";
import { TeachingWorkspaceProvider } from "@/features/teaching-workspace/context/TeachingWorkspaceContext";
import { ResearchShell } from "@/shared/components/layouts/ResearchShell";

import {
  LegacyExperimentRedirect,
  LegacySchoolSetupRedirect,
  NavigateWithSearch,
  NotFoundRoute,
} from "./redirects";
import { researchRoutes } from "./research-routes";
import { RootLayout } from "./RootLayout";
import { LessonPlanEditTopRoute } from "./top-routes";

function ResearchLayout() {
  return (
    <ResearchShell>
      <Outlet />
    </ResearchShell>
  );
}

/** The lesson-plan generator outside `/research` keeps its own workspace
 *  provider wrapper, exactly as its Next page did. */
function WorkspaceScopedGenerator({ children }: { children: React.ReactNode }) {
  return <TeachingWorkspaceProvider>{children}</TeachingWorkspaceProvider>;
}

/** Full route table — mirrors the deleted Next `src/app/` tree 1:1. */
export const routes: RouteObject[] = [
  {
    element: <RootLayout />,
    children: [
      { path: "/", element: <HomePage /> },
      { path: "/home", element: <HomePage /> },
      {
        path: "/lesson-plan",
        element: (
          <WorkspaceScopedGenerator>
            <LessonPlanGeneratorPage />
          </WorkspaceScopedGenerator>
        ),
      },
      {
        path: "/lesson-plan/new",
        element: (
          <WorkspaceScopedGenerator>
            <LessonPlanGeneratorPage />
          </WorkspaceScopedGenerator>
        ),
      },
      { path: "/lesson-plan/:planId", element: <LessonPlanEditTopRoute /> },
      { path: "/replay", element: <ReplayPage /> },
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
