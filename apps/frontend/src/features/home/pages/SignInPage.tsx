import { type ReactNode, useEffect } from "react";

import { safeNext } from "@/shared/auth/googleSignIn";
import {
  SignInDivider,
  SignInHeading,
  SignInLayout,
} from "@/shared/components/site/SignInLayout";
import { buttonVariants } from "@/shared/components/ui/button";
import { useAuthMe } from "@/shared/hooks/useAuthMe";
import { cn } from "@/shared/lib/utils";
import { Link, useRouter, useSearchParams } from "@/shared/router";

import { GoogleButton } from "../components/landing/GoogleButton";
import { ProductStack } from "../components/landing/ProductStack";
import { useGoogleSignIn } from "../hooks/useGoogleSignIn";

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
    <p className="text-sm font-medium text-destructive" data-testid="sign-in-error" role="alert">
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
          busy={google.busy}
          className="w-full text-base"
          label="Continue with Google"
          onClick={google.signIn}
        />
        {problem && <SignInProblem>{problem}</SignInProblem>}
        <SignInDivider />
        <Link
          className={cn(buttonVariants({ size: "lg", variant: "outline" }), "w-full")}
          href="/student"
        >
          Sign in as a student
        </Link>
      </SignInChoices>
    </SignInLayout>
  );
}
