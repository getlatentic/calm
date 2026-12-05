import { useEffect, type ReactNode } from "react";

import {
  SignInDivider,
  SignInHeading,
  SignInLayout,
} from "@/shared/components/site/SignInLayout";
import { safeNext } from "@/shared/auth/googleSignIn";
import { useAuthMe } from "@/shared/hooks/useAuthMe";
import { Link, useRouter, useSearchParams } from "@/shared/router";

import { GoogleButton } from "../components/landing/GoogleButton";
import { ProductStack } from "../components/landing/ProductStack";
import { useGoogleSignIn } from "../hooks/useGoogleSignIn";
import { buttonVariants } from "@/shared/components/ui/button";
import { cn } from "@/shared/lib/utils";

const SIGN_IN_PROBLEMS: Record<string, string> = {
  failed: "Google sign-in did not finish. Try again.",
  email_in_use:
    "That email already belongs to another CALM account, so this Google account cannot sign in with it.",
};

function SignInChoices({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-4">{children}</div>;
}

function SignInProblem({ children }: { children: ReactNode }) {
  return (
    <p role="alert" data-testid="sign-in-error" className="text-sm font-medium text-destructive">
      {children}
    </p>
  );
}

/** ``/sign-in``: sign in with Google. Google's sign-in comes back here when it does not finish. */
export default function SignInPage() {
  const router = useRouter();
  const { data: me } = useAuthMe();
  const params = useSearchParams();
  const next = safeNext(params.get("next"));
  const google = useGoogleSignIn(next);
  const problem = SIGN_IN_PROBLEMS[params.get("error") ?? ""];

  useEffect(() => {
    if (me && me.role !== "anonymous") router.replace(next);
  }, [me, next, router]);

  return (
    <SignInLayout aside={<ProductStack />}>
      <SignInHeading title="Sign in to CALM" />
      <SignInChoices>
        <GoogleButton
          onClick={google.signIn}
          busy={google.busy}
          label="Continue with Google"
          className="w-full text-base"
        />
        {problem && <SignInProblem>{problem}</SignInProblem>}
        <SignInDivider />
        <Link
          href="/student"
          className={cn(buttonVariants({ size: "lg", variant: "outline" }), "w-full")}
        >
          Sign in as a student
        </Link>
      </SignInChoices>
    </SignInLayout>
  );
}
