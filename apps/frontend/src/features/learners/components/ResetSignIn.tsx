import { useMutation, useQueryClient } from "@tanstack/react-query";

import { errorDetail } from "@/shared/api/errors";
import { Button } from "@/shared/components/ui/button";

import { resetSignIn } from "../api/signIns";
import { SignInCardView } from "./SignInCardView";

/** Put a learner's password back to their surname, or give them a sign-in, and show the card. */
export function ResetSignIn({ learnerId }: { learnerId: string }) {
  const queryClient = useQueryClient();
  const reset = useMutation({
    mutationFn: () => resetSignIn(learnerId),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["class-sign-ins"] }),
  });
  return (
    <section aria-label="Sign-in" className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-sm font-semibold text-foreground">Sign-in</h2>
        <Button variant="outline" size="sm" isLoading={reset.isPending} onClick={() => reset.mutate()}>
          Reset password
        </Button>
      </div>
      {reset.data ? (
        <SignInCardView fullName={reset.data.full_name} username={reset.data.username} password={reset.data.password} />
      ) : (
        <p className="text-xs text-muted-foreground">A reset puts the password back to their surname.</p>
      )}
      {reset.isError ? (
        <p role="alert" className="text-xs text-destructive">
          {errorDetail(reset.error, "The password could not be reset.")}
        </p>
      ) : null}
    </section>
  );
}
