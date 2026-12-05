import { type ReactNode, useState } from "react";

import { Button } from "@/shared/components/ui/button";
import { Label } from "@/shared/components/ui/label";
import { ErrorText, MutedText } from "@/shared/components/ui/Text";
import { Textarea } from "@/shared/components/ui/textarea";

const MIN_REASON = 3;

function ReasonForm({ children }: { children: ReactNode }) {
  return <div className="w-full space-y-2">{children}</div>;
}

function ReasonButtons({ children }: { children: ReactNode }) {
  return <div className="flex gap-2">{children}</div>;
}

/**
 * A button that asks why before it acts: the reason goes with the decision and is kept with it.
 * Used to reject a draft or take an approval back.
 */
export function ReasonAction({
  verb,
  note,
  error,
  isPending,
  onSubmit,
}: {
  error?: null | string;
  isPending: boolean;
  /** What the action does and does not change, said before the teacher commits. */
  note?: ReactNode;
  onSubmit: (reason: string) => void;
  verb: string;
}) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");

  if (!open) {
    return (
      <Button size="sm" variant="secondary" onClick={() => setOpen(true)}>
        {verb}
      </Button>
    );
  }
  const trimmed = reason.trim();
  const isTooShort = trimmed.length < MIN_REASON;
  const hasNote = Boolean(note);
  const hasError = Boolean(error);
  return (
    <ReasonForm>
      <Label className="font-semibold text-foreground" htmlFor="decision-reason">
        Why? Your reason is kept with it.
      </Label>
      <Textarea id="decision-reason" rows={2} value={reason} onChange={(event) => setReason(event.target.value)} />
      {hasNote && <MutedText size="xs">{note}</MutedText>}
      {hasError && <ErrorText size="xs">{error}</ErrorText>}
      <ReasonButtons>
        <Button disabled={isTooShort} isLoading={isPending} size="sm" onClick={() => onSubmit(trimmed)}>
          {verb}
        </Button>
        <Button size="sm" variant="secondary" onClick={() => setOpen(false)}>
          Cancel
        </Button>
      </ReasonButtons>
    </ReasonForm>
  );
}
