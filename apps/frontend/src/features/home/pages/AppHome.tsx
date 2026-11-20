import { Navigate } from "react-router";

import { useAuthMe } from "@/shared/hooks/useAuthMe";

/** Where each role starts, from ``/app``: the one address every sign-in returns to. */
const START: Record<string, string> = {
  teacher: "/app/lessons",
  admin: "/app/lessons",
  research_manager: "/research",
  rater: "/research/rater",
  student: "/learn",
};

export function AppHome() {
  const { data: actor } = useAuthMe();
  if (!actor) return null;
  return <Navigate to={START[actor.role] ?? "/sign-in"} replace />;
}
