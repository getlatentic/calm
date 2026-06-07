"use client";

import { useForm } from "react-hook-form";
import type { ReactNode } from "react";

import { API_BASE_URL } from "@/shared/api/client";
import { Button } from "@/shared/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/components/ui/Card";
import { Input } from "@/shared/components/ui/Form";
import { setAuthCode } from "@/shared/lib/auth";
import { useAuthMe, useRefreshAuthMe } from "@/shared/hooks/useAuthMe";

type CodeForm = { code: string };

/**
 * Classify an auth-me failure so we can show a meaningful error.
 *
 * `fetch()` itself throws a `TypeError` ("Failed to fetch") when the
 * connection is refused (backend down, wrong port, CORS-rejected
 * preflight); a successfully-issued request that returns 4xx/5xx is
 * wrapped in a regular `Error` by `apiRequest`. Distinguishing the two
 * matters because the fix is different — restart the backend vs. give a
 * different code.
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
 * Gates the research workspace behind the research-manager role. Non-managers
 * (teachers, anonymous callers) get a sign-in panel rather than the surfaces;
 * the backend independently enforces the same role on every write.
 *
 * Previously this gate would silently rerender the sign-in form whenever the
 * `/auth/me` fetch failed — backend down, port wrong, anything network-side.
 * The user typed a code, hit Enter, saw no feedback, no error, no progress.
 * Now we read `isError` explicitly: a network failure renders a distinct
 * "Backend unreachable" panel with the URL we tried and a retry button; an
 * HTTP error after submit surfaces inline next to the form.
 */
export function ResearchManagerGate({ children }: { children: ReactNode }) {
  const { data, isLoading, isFetching, isError, error, refetch } = useAuthMe();
  const refreshAuthMe = useRefreshAuthMe();
  const { register, handleSubmit, formState } = useForm<CodeForm>({
    defaultValues: { code: "" },
  });

  if (isLoading) {
    return <p className="py-10 text-sm text-(--muted)">Checking research access…</p>;
  }

  if (data?.is_research_manager) {
    return <>{children}</>;
  }

  // Hard error state — distinct from the "wrong code" path so the researcher
  // sees the actual failure (backend down, port misconfigured) instead of a
  // silent re-render of the sign-in form. `isError && !data` because once a
  // successful auth-me has been cached, a transient error shouldn't blow up
  // the whole gate; we only show this panel when we have no prior identity.
  if (isError && !data) {
    const describe = describeError(error);
    const isNetwork = describe.kind === "network";
    return (
      <div className="flex justify-center py-16">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle>{isNetwork ? "Backend unreachable" : "Couldn't sign in"}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-(--muted)">
              {isNetwork
                ? "The frontend couldn't reach the backend. The backend dev server is probably not running."
                : "The backend rejected the request. See the message below."}
            </p>
            <pre className="overflow-x-auto rounded-none border border-(--line) bg-(--sunken) p-3 text-xs text-(--ink-2)">
              {describe.message}
              {"\n"}
              {API_BASE_URL}/auth/me
            </pre>
            {isNetwork ? (
              <p className="text-xs text-(--muted)">
                Start it with{" "}
                <code className="rounded-none bg-(--sunken) px-1.5 py-0.5 font-mono text-xs">
                  npm run dev:backend
                </code>{" "}
                then retry.
              </p>
            ) : null}
            <Button
              type="button"
              onClick={() => {
                void refetch();
              }}
              isLoading={isFetching}
              className="w-full"
            >
              Retry
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const hasNonManagerCode = Boolean(data && data.role !== "anonymous");
  const onSubmit = ({ code }: CodeForm) => {
    if (!code.trim()) return;
    setAuthCode(code.trim());
    refreshAuthMe();
  };

  return (
    <div className="flex justify-center py-16">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>Research-manager access</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="mb-4 text-sm text-(--muted)">
            The research workspace is restricted to research managers. Enter your
            research-manager code to continue.
          </p>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-3">
            <Input
              placeholder="e.g. uncle-tosin"
              autoFocus
              aria-label="Research-manager code"
              {...register("code", { required: true })}
            />
            {hasNonManagerCode ? (
              <p className="text-xs text-(--danger)">
                The current code is signed in as <span className="font-mono">{data?.role}</span>,
                which isn&apos;t a research manager. Enter a research-manager code.
              </p>
            ) : null}
            {isError ? (
              // Re-verify failed after submit. Distinct from the top-level
              // "Backend unreachable" panel because we have a prior identity
              // cached — keep the form visible, surface the error inline.
              <p className="text-xs text-(--danger)">
                Couldn&apos;t verify the code:{" "}
                <span className="font-mono">{describeError(error).message}</span>
              </p>
            ) : null}
            <Button
              type="submit"
              className="w-full"
              isLoading={formState.isSubmitting || isFetching}
            >
              Enter research workspace
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
