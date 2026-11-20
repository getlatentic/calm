import { useMutation } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";

import { errorDetail } from "@/shared/api/errors";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { useRefreshAuthMe } from "@/shared/hooks/useAuthMe";

import { changeLearnerPassword } from "../api/learnerSignIn";

const MIN_LENGTH = 6;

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
    <main className="min-h-screen bg-(--bg) px-4 py-10 sm:px-6">
      <div className="mx-auto flex w-full max-w-[400px] flex-col gap-6">
        <div className="flex flex-col gap-2">
          <h1 className="text-[28px] font-light tracking-[-0.01em] text-(--ink)">Choose your password</h1>
          <p className="text-sm text-(--ink-2)">Your first password is your surname. Choose one only you know.</p>
        </div>
        <form onSubmit={submit} className="flex flex-col gap-4">
          <Label className="flex flex-col items-stretch gap-2 font-normal">
            <span className="text-xs font-semibold text-(--ink-2)">Password on your card</span>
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
            <span className="text-xs font-semibold text-(--ink-2)">New password</span>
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
            <span className="text-xs font-semibold text-(--ink-2)">New password again</span>
            <Input
              required
              type="password"
              autoComplete="new-password"
              value={again}
              data-testid="new-password-again"
              onChange={(event) => setAgain(event.target.value)}
            />
          </Label>
          <Button type="submit" data-testid="save-password" isLoading={change.isPending} className="self-start">
            Save password
          </Button>
          {mismatch ? (
            <p role="alert" className="text-sm text-(--danger-ink)">
              The two new passwords are not the same.
            </p>
          ) : null}
          {change.isError ? (
            <p role="alert" className="text-sm text-(--danger-ink)">
              {errorDetail(change.error, "The password could not be saved.")}
            </p>
          ) : null}
        </form>
      </div>
    </main>
  );
}
