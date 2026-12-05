import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";

import { apiFetch } from "@/shared/api/client";
import { useRefreshAuthMe } from "@/shared/hooks/useAuthMe";
import { setSessionToken } from "@/shared/lib/auth";
import { useRouter } from "@/shared/router";

type SignedIn = {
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

/** Trades the one-time code for a session, then goes on to `next`. Reports whether the code failed. */
export function useSignInHandoff(next: string): { failed: boolean } {
  const router = useRouter();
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

  return { failed: code === null || handoff.isError };
}
