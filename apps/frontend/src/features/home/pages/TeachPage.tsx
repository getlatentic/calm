import { type ReactNode, useEffect } from "react";

import { SignInDivider, SignInHeading, SignInLayout } from "@/shared/components/site/SignInLayout";
import { Button } from "@/shared/components/ui/button";
import { useAuthMe } from "@/shared/hooks/useAuthMe";
import { useRouter } from "@/shared/router";

import { GoogleButton } from "../components/landing/GoogleButton";
import { ProductStack } from "../components/landing/ProductStack";
import { useGoogleSignIn } from "../hooks/useGoogleSignIn";
import { GUEST_HOME, useGuestTeacher } from "../hooks/useGuestTeacher";

function TeachChoices({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-4">{children}</div>;
}

function GuestTerms() {
  return (
    <p className="text-sm text-muted-foreground">
      You get a JSS1 Mathematics class of your own for a day, and 20 asks of the chat.
    </p>
  );
}

function GuestProblem({ children }: { children: ReactNode }) {
  return (
    <p className="text-sm font-medium text-destructive" data-testid="guest-teacher-error" role="alert">
      {children}
    </p>
  );
}

/** ``/teach``: try CALM as a teacher without signing up, or sign in with Google to keep the work. */
export default function TeachPage() {
  const router = useRouter();
  const { data: me } = useAuthMe();
  const guest = useGuestTeacher();
  const google = useGoogleSignIn(GUEST_HOME);

  useEffect(() => {
    if (me && me.role !== "anonymous") {
      router.replace(GUEST_HOME);
    }
  }, [me, router]);

  return (
    <SignInLayout aside={<ProductStack />}>
      <SignInHeading
        line="Plan a lesson and make its materials with the chat. No sign-up."
        title="Try CALM as a teacher"
      />
      <TeachChoices>
        <Button
          className="w-full text-base"
          data-testid="guest-teacher-start"
          disabled={guest.busy}
          size="lg"
          onClick={guest.start}
        >
          {guest.label}
        </Button>
        <GuestTerms />
        {guest.problem && <GuestProblem>{guest.problem}</GuestProblem>}
        <SignInDivider />
        <GoogleButton
          busy={google.busy}
          className="w-full text-base"
          label="Sign in with Google to keep your work"
          onClick={google.signIn}
        />
      </TeachChoices>
    </SignInLayout>
  );
}
