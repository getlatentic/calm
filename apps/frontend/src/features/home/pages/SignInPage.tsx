import { useEffect } from "react";

import { SignInHeading, SignInLayout } from "@/shared/components/site/SignInLayout";
import { useAuthMe } from "@/shared/hooks/useAuthMe";
import { Link, useRouter, useSearchParams } from "@/shared/router";

import { GoogleButton } from "../components/landing/GoogleButton";
import { ProductStack } from "../components/landing/ProductStack";
import { useGoogleSignIn } from "../hooks/useGoogleSignIn";

/** ``/sign-in``: sign in with Google. Google's sign-in comes back here when it does not finish. */
export default function SignInPage() {
  const router = useRouter();
  const { data: me } = useAuthMe();
  const google = useGoogleSignIn("/research");
  const failed = useSearchParams().get("error") === "failed";

  useEffect(() => {
    if (me && me.role !== "anonymous") router.replace("/research");
  }, [me, router]);

  return (
    <SignInLayout aside={<ProductStack />}>
      <SignInHeading title="Sign in to CALM" line="Lesson plans, class materials and a note for every learner." />
      <div className="flex flex-col gap-3">
        <GoogleButton
          onClick={google.signIn}
          busy={google.busy}
          label="Continue with Google"
          className="w-full text-base lg:text-lg"
        />
        {failed ? (
          <p role="alert" data-testid="sign-in-error" className="text-sm font-medium text-(--danger)">
            Google sign-in did not finish. Try again.
          </p>
        ) : null}
        <Link
          href="/student"
          className="inline-flex h-12 items-center justify-center rounded-md border border-(--line-2) bg-(--surface) px-5 font-semibold text-(--ink) no-underline shadow-(--shadow) hover:bg-(--sunken) w-full text-base lg:text-lg"
        >
          I&apos;m a student
        </Link>
      </div>
    </SignInLayout>
  );
}
