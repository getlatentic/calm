import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";

import { apiFetch } from "@/shared/api/client";
import { safeNext } from "@/shared/auth/googleSignIn";
import { Wordmark } from "@/shared/brand/Wordmark";
import { useRefreshAuthMe } from "@/shared/hooks/useAuthMe";
import { setSessionToken } from "@/shared/lib/auth";
import { Link, useRouter, useSearchParams } from "@/shared/router";

interface SignedIn {
  session_token: string;
  role: string;
}

/** The one-time code Google sign-in left in the address, taken out of it at once. */
function takeHandoffCode(): string | null {
  const code = new URLSearchParams(window.location.hash.slice(1)).get("code");
  if (window.location.hash) {
    window.history.replaceState(
      window.history.state,
      "",
      window.location.pathname + window.location.search,
    );
  }
  return code;
}

/** ``/sign-in/done``: Google sent the visitor back; trade the code for a session, then go on. */
export default function SignInDonePage() {
  const router = useRouter();
  const next = safeNext(useSearchParams().get("next"));
  const refreshAuthMe = useRefreshAuthMe();
  const [code] = useState(takeHandoffCode);
  // A query, not an effect: the code works once, and a query runs once for its key.
  const handoff = useQuery({
    queryKey: ["sign-in-handoff", code],
    queryFn: () =>
      apiFetch<SignedIn>("/auth/oidc/handoff", {
        method: "POST",
        body: JSON.stringify({ code }),
      }),
    enabled: code !== null,
    retry: false,
    staleTime: Infinity,
    gcTime: Infinity,
  });

  useEffect(() => {
    if (!handoff.data) return;
    setSessionToken(handoff.data.session_token);
    refreshAuthMe();
    router.replace(next);
  }, [handoff.data, next, refreshAuthMe, router]);

  const failed = code === null || handoff.isError;
  return (
    <main className="min-h-screen bg-background px-4 py-10 sm:px-6">
      <div className="mx-auto flex w-full max-w-[400px] flex-col gap-6">
        <Link href="/" className="self-start no-underline">
          <Wordmark />
        </Link>
        {failed ? (
          <>
            <p role="alert" className="text-sm text-destructive">
              This sign-in expired.
            </p>
            <Link href="/sign-in" className="text-primary underline">
              Sign in again
            </Link>
          </>
        ) : (
          <p className="text-sm text-muted-foreground">Signing in…</p>
        )}
      </div>
    </main>
  );
}
