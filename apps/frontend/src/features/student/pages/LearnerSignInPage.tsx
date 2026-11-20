import { useMutation } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";

import { errorDetail } from "@/shared/api/errors";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { SignInHeading, SignInLayout, SignInPicture } from "@/shared/components/site/SignInLayout";
import { useRefreshAuthMe } from "@/shared/hooks/useAuthMe";
import { setSessionToken } from "@/shared/lib/auth";
import { Link, useRouter } from "@/shared/router";

import { signInLearner } from "../api/learnerSignIn";

export const STUDENT_HOME = "/research/student";

const TABLET = { src: "/brand/tablet.webp", width: 640, height: 616 };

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
    <SignInLayout aside={<SignInPicture {...TABLET} />}>
        <SignInHeading title="Student sign-in" line="Your student ID and first password are on the card your teacher gave you." />
        <form onSubmit={submit} className="flex flex-col gap-4">
          <Label className="flex flex-col items-stretch gap-2 font-normal">
            <span className="text-sm font-semibold text-(--ink)">Student ID</span>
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
            <span className="text-sm font-semibold text-(--ink)">Password</span>
            <Input
              required
              type="password"
              autoComplete="current-password"
              data-testid="student-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </Label>
          <Button type="submit" data-testid="student-sign-in" isLoading={signIn.isPending} size="lg" className="h-12 w-full text-base">
            Sign in
          </Button>
          {signIn.isError ? (
            <p role="alert" className="text-sm text-(--danger-ink)">
              {errorDetail(signIn.error, "Signing in did not work. Try again.")}
            </p>
          ) : null}
        </form>
      <p className="text-center text-sm text-(--ink-2) lg:text-left">
        A teacher?{" "}
        <Link href="/sign-in" className="font-semibold text-(--accent-deep) underline">
          Sign in with Google
        </Link>
      </p>
    </SignInLayout>
  );
}
