import { apiFetch } from "@/shared/api/client";

type GuestClaim = { guest_claim: string };

/** A one-time claim on the guest's work, sent with their Google sign-in so the work goes along. */
export const claimGuestWork = () =>
  apiFetch<GuestClaim>("/auth/guest-teacher/claim", { method: "POST" }).then(
    ({ guest_claim }) => guest_claim,
  );
