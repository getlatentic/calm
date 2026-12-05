import type { ReactNode } from "react";

import { Navigate, useLocation } from "react-router";

import { PageSkeleton } from "@/shared/components/loading/LoadingSkeletons";
import { useAuthMe } from "@/shared/hooks/useAuthMe";
import { assertNever } from "@/shared/lib/assertNever";

import { gateView } from "./gateView";
import { ServiceUnavailable } from "./ServiceUnavailable";

/**
 * Gates the research workspace behind any signed-in role. A signed-out visitor goes to
 * ``/sign-in``; teacher, rater, student, admin and research-manager all pass through and the
 * role-aware home picks their landing. WHICH pages a signed-in role may render is
 * ``ResearchRoleGuard``'s job (it sits just inside this gate); the backend enforces each
 * action on every request. When the service cannot be reached the gate says so and offers a
 * retry, rather than sending the visitor to sign in again.
 */
export function ResearchManagerGate({ children }: { children: ReactNode }) {
  const { data, isLoading, isFetching, isError, error, refetch } = useAuthMe();
  const { pathname, search } = useLocation();
  const view = gateView({
    isLoading,
    isError,
    error,
    signedIn: Boolean(data && data.role !== "anonymous"),
    location: `${pathname}${search}`,
  });

  switch (view.kind) {
    case "loading":
      return <PageSkeleton label="Loading" />;
    case "open":
      return <>{children}</>;
    case "sign-in":
      return <Navigate replace to={view.to} />;
    case "unreachable":
      return (
        <ServiceUnavailable
          detail={view.detail}
          reason={view.reason}
          retrying={isFetching}
          onRetry={() => {
            void refetch();
          }}
        />
      );
    default:
      return assertNever(view);
  }
}
