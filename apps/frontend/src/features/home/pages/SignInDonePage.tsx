import type { ReactNode } from "react";

import { safeNext } from "@/shared/auth/googleSignIn";
import { Wordmark } from "@/shared/brand/Wordmark";
import { Link, useSearchParams } from "@/shared/router";

import { useSignInHandoff } from "../hooks/useSignInHandoff";

function DoneMain({ children }: { children: ReactNode }) {
  return <main className="min-h-screen bg-background px-4 py-10 sm:px-6">{children}</main>;
}

function DoneColumn({ children }: { children: ReactNode }) {
  return <div className="mx-auto flex w-full max-w-[400px] flex-col gap-6">{children}</div>;
}

function HomeLink() {
  return (
    <Link className="self-start no-underline" href="/">
      <Wordmark />
    </Link>
  );
}

function WaitText({ children }: { children: ReactNode }) {
  return <p className="text-sm text-muted-foreground">{children}</p>;
}

function ErrorAlert({ children }: { children: ReactNode }) {
  return (
    <p className="text-sm text-destructive" role="alert">
      {children}
    </p>
  );
}

function HandoffStatus({ failed }: { failed: boolean }) {
  if (!failed) {
    return <WaitText>Signing in…</WaitText>;
  }
  return (
    <>
      <ErrorAlert>This sign-in expired.</ErrorAlert>
      <Link className="text-primary underline" href="/sign-in">
        Sign in again
      </Link>
    </>
  );
}

/** ``/sign-in/done``: Google sent the visitor back; trade the code for a session, then go on. */
export default function SignInDonePage() {
  const next = safeNext(useSearchParams().get("next"));
  const { failed } = useSignInHandoff(next);
  return (
    <DoneMain>
      <DoneColumn>
        <HomeLink />
        <HandoffStatus failed={failed} />
      </DoneColumn>
    </DoneMain>
  );
}
