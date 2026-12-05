import { useMutation, useQueryClient } from "@tanstack/react-query";

import { errorDetail } from "@/shared/api/errors";
import { Button } from "@/shared/components/ui/button";
import { ErrorMessage } from "@/shared/components/ui/ErrorMessage";

import { resetSignIn, type SignInCard } from "../api/signIns";
import { LabelledSection, SectionHeader, SectionTitle, SmallHint } from "./LearnerParts";
import { SignInCardView } from "./SignInCardView";

function ResetResult({ card }: { card: SignInCard | undefined }) {
  if (!card) {
    return <SmallHint>A reset puts the password back to their surname.</SmallHint>;
  }
  return <SignInCardView fullName={card.full_name} password={card.password} username={card.username} />;
}

/** Put a learner's password back to their surname, or give them a sign-in, and show the card. */
export function ResetSignIn({ learnerId }: { learnerId: string }) {
  const queryClient = useQueryClient();
  const reset = useMutation({
    mutationFn: () => resetSignIn(learnerId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["class-sign-ins"] });
    },
  });
  return (
    <LabelledSection gap={3} label="Sign-in">
      <SectionHeader>
        <SectionTitle bold>Sign-in</SectionTitle>
        <Button isLoading={reset.isPending} size="sm" variant="outline" onClick={() => reset.mutate()}>
          Reset password
        </Button>
      </SectionHeader>
      <ResetResult card={reset.data} />
      {reset.isError && (
        <ErrorMessage alert size="xs">
          {errorDetail(reset.error, "The password could not be reset.")}
        </ErrorMessage>
      )}
    </LabelledSection>
  );
}
