import { useMutation } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";

import { errorDetail } from "@/shared/api/errors";
import { Wordmark } from "@/shared/brand/Wordmark";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { useRefreshAuthMe } from "@/shared/hooks/useAuthMe";
import { setSessionToken } from "@/shared/lib/auth";
import { Link, useRouter } from "@/shared/router";

import { signInLearner } from "../api/learnerSignIn";

export const STUDENT_HOME = "/research/student";

/** ``/student``: a learner signs in with the student ID and password on their card. */
export default function LearnerSignInPage() {
  const router = useRouter();
  const refreshAuthMe = useRefreshAuthMe();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const signIn = useMutation({
    mutationFn: () => signInLearner(username.trim(), password),
    onSuccess: ({ session_token }) => {
      setSessionToken(session_token);
      refreshAuthMe();
      router.replace(STUDENT_HOME);
    },
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    signIn.mutate();
  };

  return (
    <main className="min-h-screen bg-(--bg) px-4 py-10 sm:px-6">
      <div className="mx-auto flex w-full max-w-[400px] flex-col gap-6">
        <Link href="/" className="self-start no-underline">
          <Wordmark />
        </Link>
        <h1 className="text-[32px] font-light tracking-[-0.01em] text-(--ink)">Student sign-in</h1>
        <form onSubmit={submit} className="flex flex-col gap-4">
          <Label className="flex flex-col items-stretch gap-2 font-normal">
            <span className="text-xs font-semibold text-(--ink-2)">Student ID</span>
            <Input
              required
              autoComplete="username"
              autoCapitalize="characters"
              placeholder="OBI-4821"
              data-testid="student-id"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              className="font-mono"
            />
          </Label>
          <Label className="flex flex-col items-stretch gap-2 font-normal">
            <span className="text-xs font-semibold text-(--ink-2)">Password</span>
            <Input
              required
              type="password"
              autoComplete="current-password"
              data-testid="student-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </Label>
          <Button type="submit" data-testid="student-sign-in" isLoading={signIn.isPending} className="self-start">
            Sign in
          </Button>
          {signIn.isError ? (
            <p role="alert" className="text-sm text-(--danger-ink)">
              {errorDetail(signIn.error, "Signing in did not work. Try again.")}
            </p>
          ) : null}
        </form>
        <p className="text-xs text-(--ink-2)">Your student ID and first password are on the card your teacher gave you.</p>
      </div>
    </main>
  );
}
