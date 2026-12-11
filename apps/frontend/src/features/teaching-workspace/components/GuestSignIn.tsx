import { useGoogleSignIn } from "@/features/home/hooks/useGoogleSignIn";
import { Button } from "@/shared/components/ui/button";
import { useAuthMe } from "@/shared/hooks/useAuthMe";

/** For a guest from /teach, above their name: signing in with Google keeps what they made. */
export function GuestSignIn() {
  const { data: me } = useAuthMe();
  const google = useGoogleSignIn("/app");
  if (!me?.is_guest) {
    return null;
  }
  const look = {
    className: "justify-start px-2 text-primary group-data-[collapsible=icon]:hidden",
    size: "sm",
    variant: "link",
  } as const;
  return (
    <Button {...look} data-testid="guest-sign-in" disabled={google.busy} onClick={google.signIn}>
      Sign in to keep your work
    </Button>
  );
}
