import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router";

import { PageSkeleton } from "@/shared/components/loading/LoadingSkeletons";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/shared/components/ui/collapsible";
import { signInPath } from "@/shared/auth/googleSignIn";
import { useAuthMe } from "@/shared/hooks/useAuthMe";
import { Link } from "@/shared/router";

/**
 * Classify an auth-me failure so we can show a meaningful error.
 *
 * `fetch()` itself throws a `TypeError` ("Failed to fetch") when the
 * connection is refused (backend down, wrong port, CORS-rejected
 * preflight); a successfully-issued request that returns 4xx/5xx is
 * wrapped in a regular `Error` by `apiRequest`. Distinguishing the two
 * matters because the fix is different — restart the backend vs. sign in again.
 */
function describeError(error: unknown): { kind: "network" | "http"; message: string } {
  if (error instanceof TypeError) {
    return {
      kind: "network",
      message: error.message || "Could not reach the backend.",
    };
  }
  if (error instanceof Error) {
    return { kind: "http", message: error.message || "Request failed." };
  }
  return { kind: "http", message: "Unknown error." };
}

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
  const isAuthenticated = Boolean(data && data.role !== "anonymous");

  if (isLoading) {
    return <PageSkeleton label="Loading" />;
  }
  if (isAuthenticated) {
    return <>{children}</>;
  }
  if (!isError) {
    return <Navigate to={signInPath(`${pathname}${search}`)} replace />;
  }
  const describe = describeError(error);
  const isNetworkError = describe.kind === "network";

  return (
    <div className="flex justify-center py-16">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>
            {isNetworkError ? "We can't reach the service" : "Something went wrong"}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <p className="text-muted-foreground">
            {isNetworkError
              ? "The system is temporarily unavailable. Try again in a moment."
              : "We couldn't check your sign-in just now. Try again, or sign in again."}
          </p>
          <div className="flex items-center gap-4">
            <Button
              variant="link"
              onClick={() => {
                void refetch();
              }}
              disabled={isFetching}
              className="h-auto p-0 font-semibold text-primary underline hover:no-underline"
            >
              {isFetching ? "Trying…" : "Try again"}
            </Button>
            <Link href="/sign-in" className="text-muted-foreground underline">
              Sign in
            </Link>
          </div>
          <Collapsible className="text-[11px] text-muted-foreground">
            <CollapsibleTrigger className="cursor-pointer text-left">Technical details</CollapsibleTrigger>
            <CollapsibleContent render={<p />} className="mt-1 break-words font-mono text-muted-foreground">
              {describe.message}
            </CollapsibleContent>
          </Collapsible>
        </CardContent>
      </Card>
    </div>
  );
}
