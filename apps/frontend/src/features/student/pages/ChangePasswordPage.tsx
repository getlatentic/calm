import { useMutation } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";

import { errorDetail } from "@/shared/api/errors";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { signOut } from "@/shared/auth/signOut";
import { SignInHeading, SignInLayout, SignInPicture } from "@/shared/components/site/SignInLayout";
import { useAuthMe, useRefreshAuthMe } from "@/shared/hooks/useAuthMe";

import { changeLearnerPassword } from "../api/learnerSignIn";

const MIN_LENGTH = 6;
const TABLET = { src: "/brand/tablet.webp", width: 640, height: 616 };

/** Who is signed in, and a way out for someone who is not them. */
function NotYou({ name }: { name: string | null }) {
  const refreshAuthMe = useRefreshAuthMe();
  return (
    <p className="text-sm text-muted-foreground">
      {name ? `Signed in as ${name} · ` : null}
      <Button
        variant="link"
        className="h-auto p-0 text-sm"
        onClick={() => void signOut().finally(refreshAuthMe)}
        data-testid="not-you"
      >
        Not you?
      </Button>
    </p>
  );
}

/** A learner on their starting password chooses their own before anything else. */
export default function ChangePasswordPage() {
  const { data: me } = useAuthMe();
  const firstName = me?.full_name?.trim().split(/\s+/)[0] ?? null;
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
    <SignInLayout aside={<SignInPicture {...TABLET} />} corner={<NotYou name={me?.full_name ?? null} />}>
      <SignInHeading
        title={firstName ? `Hi ${firstName}, choose your password` : "Choose your password"}
        line="The password on your card is your surname. Choose a new one that only you know."
      />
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
          <div className="flex flex-col gap-2">
            <Label className="flex flex-col items-stretch gap-2 font-normal">
              <span className="text-sm font-semibold text-foreground">New password</span>
              <Input
                required
                type="password"
                autoComplete="new-password"
                minLength={MIN_LENGTH}
                aria-describedby="new-password-rule"
                data-testid="new-password"
                value={next}
                onChange={(event) => setNext(event.target.value)}
              />
            </Label>
            <span id="new-password-rule" className="text-xs text-muted-foreground">
              At least {MIN_LENGTH} characters
            </span>
          </div>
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
            Save and continue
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
