import { useGoogleSignIn } from "@/features/home/hooks/useGoogleSignIn";
import { Button } from "@/shared/components/ui/button";
import { useAuthMe } from "@/shared/hooks/useAuthMe";

/** For a guest from /teach: their class lasts a day, and signing in with Google keeps teaching going. */
export function GuestNotice() {
  const { data: me } = useAuthMe();
  const google = useGoogleSignIn("/app");
  if (!me?.is_guest) {
    return null;
  }
  return (
    <aside aria-label="Guest class" className="ml-auto flex items-center gap-3 text-sm" data-testid="guest-notice">
      <span className="hidden whitespace-nowrap text-muted-foreground md:inline">Guest class · ends in a day</span>
      <Button disabled={google.busy} size="sm" variant="outline" onClick={google.signIn}>
        Sign in with Google
      </Button>
    </aside>
  );
}
