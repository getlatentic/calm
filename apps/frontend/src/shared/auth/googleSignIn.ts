import { API_BASE_URL } from "@/shared/api/client";

/**
 * Where Google sign-in starts: the API sends the browser on to Google, and Google's reply comes
 * back to ``/sign-in/done`` here, which opens ``next``. A guest's claim takes their work along.
 */
export function googleSignInUrl(next: string, guestClaim?: string): string {
  const query = new URLSearchParams({ origin: window.location.origin, next });
  if (guestClaim) {
    query.set("guest_claim", guestClaim);
  }
  return `${API_BASE_URL}/auth/oidc/google/start?${query.toString()}`;
}

/** The sign-in page, which opens ``next`` once the visitor is signed in. */
export function signInPath(next: string): string {
  return `/sign-in?${new URLSearchParams({ next }).toString()}`;
}

/** A page of this site to open after sign-in; anything else opens the default. */
export function safeNext(next: null | string, fallback = "/app"): string {
  if (!next?.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) {
    return fallback;
  }
  return next;
}
