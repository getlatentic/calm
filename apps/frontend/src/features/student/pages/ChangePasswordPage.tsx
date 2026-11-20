import { useMutation } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";

import { errorDetail } from "@/shared/api/errors";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { SignInHeading, SignInLayout, SignInPicture } from "@/shared/components/site/SignInLayout";
import { useRefreshAuthMe } from "@/shared/hooks/useAuthMe";

import { changeLearnerPassword } from "../api/learnerSignIn";

const MIN_LENGTH = 6;
const TABLET = { src: "/brand/tablet.webp", width: 640, height: 616 };

/** A learner on their starting password chooses their own before anything else. */
export default function ChangePasswordPage() {
  const refreshAuthMe = useRefreshAuthMe();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const [mismatch, setMismatch] = useState(false);
  const change = useMutation({
    mutationFn: () => changeLearnerPassword(current, next),
    onSuccess: () => refreshAuthMe(),
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    setMismatch(next !== again);
    if (next === again) change.mutate();
  };

  return (
    <SignInLayout aside={<SignInPicture {...TABLET} />}>
      <SignInHeading title="Choose your password" line="Your first password is your surname. Choose one only you know." />
        <form onSubmit={submit} className="flex flex-col gap-4">
          <Label className="flex flex-col items-stretch gap-2 font-normal">
            <span className="text-sm font-semibold text-foreground">Password on your card</span>
            <Input
              required
              type="password"
              autoComplete="current-password"
              data-testid="card-password"
              value={current}
              onChange={(event) => setCurrent(event.target.value)}
            />
          </Label>
          <Label className="flex flex-col items-stretch gap-2 font-normal">
            <span className="text-sm font-semibold text-foreground">New password</span>
            <Input
              required
              type="password"
              autoComplete="new-password"
              minLength={MIN_LENGTH}
              data-testid="new-password"
              value={next}
              onChange={(event) => setNext(event.target.value)}
            />
          </Label>
          <Label className="flex flex-col items-stretch gap-2 font-normal">
            <span className="text-sm font-semibold text-foreground">New password again</span>
            <Input
              required
              type="password"
              autoComplete="new-password"
              value={again}
              data-testid="new-password-again"
              onChange={(event) => setAgain(event.target.value)}
            />
          </Label>
          <Button type="submit" data-testid="save-password" isLoading={change.isPending} size="lg" className="h-12 w-full text-base">
            Save password
          </Button>
          {mismatch ? (
            <p role="alert" className="text-sm text-destructive">
              The two new passwords are not the same.
            </p>
          ) : null}
          {change.isError ? (
            <p role="alert" className="text-sm text-destructive">
              {errorDetail(change.error, "The password could not be saved.")}
            </p>
          ) : null}
        </form>
    </SignInLayout>
  );
}
