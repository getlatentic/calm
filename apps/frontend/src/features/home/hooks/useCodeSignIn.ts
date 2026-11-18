import { useState } from "react";

import { fetchAuthMe } from "@/shared/api/auth";
import { useRefreshAuthMe } from "@/shared/hooks/useAuthMe";
import { clearAuthCode, setAuthCode } from "@/shared/lib/auth";

/** Sign in with an access code: the code is kept only when the service recognises it. */
export function useCodeSignIn(onSignedIn: () => void) {
  const refreshAuthMe = useRefreshAuthMe();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const signIn = async (code: string) => {
    const trimmed = code.trim();
    if (!trimmed || busy) return;
    setBusy(true);
    setError(null);
    setAuthCode(trimmed);
    refreshAuthMe();
    try {
      const result = await fetchAuthMe();
      if (result.role && result.role !== "anonymous") {
        onSignedIn();
        return;
      }
      clearAuthCode();
      refreshAuthMe();
      setError("That access code isn't recognised.");
    } catch {
      clearAuthCode();
      refreshAuthMe();
      setError("We can't reach the service. Try again in a moment.");
    } finally {
      setBusy(false);
    }
  };

  return { signIn, error, busy };
}
