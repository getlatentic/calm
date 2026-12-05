import { Navigate } from "react-router";

import { useAuthMe } from "@/shared/hooks/useAuthMe";

/** Where each role starts, from ``/app``: the one address every sign-in returns to. */
const START: Record<string, string> = {
  teacher: "/app/home",
  admin: "/app/home",
  research_manager: "/research",
  rater: "/research/rater",
  student: "/learn",
};

export function AppHome() {
  const { data: actor } = useAuthMe();
  if (!actor) {
    return null;
  }
  const destination = START[actor.role] ?? "/sign-in";
  return <Navigate replace to={destination} />;
}
