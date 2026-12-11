import { useMutation } from "@tanstack/react-query";

import { googleSignInUrl } from "@/shared/auth/googleSignIn";

import { claimGuestWork } from "../api/guestClaim";

/** Leave for Google's sign-in with a claim on the guest's work; back at ``next``, the work is theirs. */
export function useKeepGuestWork(next: string) {
  const claim = useMutation({
    mutationFn: claimGuestWork,
    onSuccess: (guestClaim) => window.location.assign(googleSignInUrl(next, guestClaim)),
  });
  return {
    busy: claim.isPending || claim.isSuccess,
    label: claim.isError ? "Try signing in again" : "Sign in to keep your work",
    signIn: () => claim.mutate(),
  };
}
