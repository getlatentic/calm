import { Button } from "@/shared/components/ui/button";
import { useAuthMe } from "@/shared/hooks/useAuthMe";

import { useKeepGuestWork } from "../hooks/useKeepGuestWork";

/** For a guest from /app/chat, above their name: signing in with Google takes what they made along. */
export function GuestSignIn() {
  const { data: me } = useAuthMe();
  const keep = useKeepGuestWork("/app");
  if (!me?.is_guest) {
    return null;
  }
  const look = {
    className: "justify-start px-2 text-primary group-data-[collapsible=icon]:hidden",
    size: "sm",
    variant: "link",
  } as const;
  return (
    <Button {...look} data-testid="guest-sign-in" disabled={keep.busy} onClick={keep.signIn}>
      {keep.label}
    </Button>
  );
}
