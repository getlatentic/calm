import { useEffect } from "react";

import {
  SignInDivider,
  SignInHeading,
  SignInLayout,
} from "@/shared/components/site/SignInLayout";
import { useAuthMe } from "@/shared/hooks/useAuthMe";
import { Link, useRouter, useSearchParams } from "@/shared/router";

import { GoogleButton } from "../components/landing/GoogleButton";
import { ProductStack } from "../components/landing/ProductStack";
import { useGoogleSignIn } from "../hooks/useGoogleSignIn";
import { buttonVariants } from "@/shared/components/ui/button";
import { cn } from "@/shared/lib/utils";

/** ``/sign-in``: sign in with Google. Google's sign-in comes back here when it does not finish. */
export default function SignInPage() {
  const router = useRouter();
  const { data: me } = useAuthMe();
  const google = useGoogleSignIn("/app");
  const failed = useSearchParams().get("error") === "failed";

  useEffect(() => {
    if (me && me.role !== "anonymous") router.replace("/app");
  }, [me, router]);

  return (
    <SignInLayout aside={<ProductStack />}>
      <SignInHeading title="Sign in to CALM" />
      <div className="flex flex-col gap-4">
        <GoogleButton
          onClick={google.signIn}
          busy={google.busy}
          label="Continue with Google"
          className="w-full text-base"
        />
        {failed ? (
          <p
            role="alert"
            data-testid="sign-in-error"
            className="text-sm font-medium text-destructive"
          >
            Google sign-in did not finish. Try again.
          </p>
        ) : null}
        <SignInDivider />
        <Link
          href="/student"
          className={cn(buttonVariants({ size: "lg", variant: "outline" }), "w-full")}
        >
          Sign in as a student
        </Link>
      </div>
    </SignInLayout>
  );
}
