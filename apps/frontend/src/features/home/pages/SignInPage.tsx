import { useEffect } from "react";

import { Wordmark } from "@/shared/brand/Wordmark";
import { useAuthMe } from "@/shared/hooks/useAuthMe";
import { Link, useRouter } from "@/shared/router";

import { GoogleButton } from "../components/landing/GoogleButton";
import { useGoogleSignIn } from "../hooks/useGoogleSignIn";

/** ``/sign-in``: sign in with Google, through the graspy account. */
export default function SignInPage() {
  const router = useRouter();
  const { data: me } = useAuthMe();
  const open = () => router.push("/research");
  const google = useGoogleSignIn(open);

  useEffect(() => {
    if (me && me.role !== "anonymous") router.replace("/research");
  }, [me, router]);

  return (
    <main className="min-h-screen bg-(--bg) px-4 py-10 sm:px-6">
      <div className="mx-auto flex w-full max-w-[400px] flex-col gap-6">
        <Link href="/" className="self-start no-underline">
          <Wordmark />
        </Link>
        <h1 className="text-[32px] font-light tracking-[-0.01em] text-(--ink)">Sign in</h1>
        <GoogleButton onClick={() => void google.signIn()} busy={google.busy} label="Continue with Google" />
        {google.error ? (
          <p role="alert" className="text-sm text-(--danger-ink)">
            {google.error}
          </p>
        ) : null}
        <p className="text-sm text-(--ink-2)">
          A student?{" "}
          <Link href="/student" className="text-(--accent-deep) underline">
            Sign in with your student ID
          </Link>
        </p>
      </div>
    </main>
  );
}
