import { useEffect, useState } from "react";

import { apiFetch } from "@/shared/api/client";
import { googleIdToken, prepareGoogleSignIn } from "@/shared/auth/googleSignIn";
import { useRefreshAuthMe } from "@/shared/hooks/useAuthMe";
import { setSessionToken } from "@/shared/lib/auth";

interface GoogleSignInResponse {
  session_token: string;
  role: string;
  new_account: boolean;
}

/** Sign in with Google through Graspy's account; the API then opens a CALM session. */
export function useGoogleSignIn(onSignedIn: () => void) {
  const refreshAuthMe = useRefreshAuthMe();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => prepareGoogleSignIn(), []);

  const signIn = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const idToken = await googleIdToken();
      const signedIn = await apiFetch<GoogleSignInResponse>("/auth/google", {
        method: "POST",
        body: JSON.stringify({ id_token: idToken }),
      });
      setSessionToken(signedIn.session_token);
      refreshAuthMe();
      onSignedIn();
    } catch (cause) {
      const closed = String(cause).includes("popup-closed-by-user");
      setError(closed ? null : "Google sign-in did not finish. Try again.");
    } finally {
      setBusy(false);
    }
  };

  return { signIn, error, busy };
}
