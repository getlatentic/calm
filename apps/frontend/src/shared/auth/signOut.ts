import { API_BASE_URL } from "@/shared/api/client";
import { clearCredentials, getSessionToken } from "@/shared/lib/auth";

import { signOutOfGoogle } from "./googleSignIn";

/** End the session on the server, then forget every credential this browser holds. */
export async function signOut(): Promise<void> {
  const session = getSessionToken();
  clearCredentials();
  if (session) {
    await fetch(`${API_BASE_URL}/auth/sign-out`, {
      method: "POST",
      headers: { Authorization: `Bearer ${session}` },
      signal: AbortSignal.timeout(5000),
    }).catch(() => undefined);
  }
  await signOutOfGoogle().catch(() => undefined);
}
