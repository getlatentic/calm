import { useState } from "react";

import { googleSignInUrl } from "@/shared/auth/googleSignIn";

/** Leave for Google's sign-in page; after it, the browser comes back to ``next``. */
export function useGoogleSignIn(next: string) {
  const [busy, setBusy] = useState(false);

  const signIn = () => {
    setBusy(true);
    window.location.assign(googleSignInUrl(next));
  };

  return { signIn, busy };
}
