import type { ChangeEvent } from "react";

import { Button, buttonVariants } from "@/shared/components/ui/button";
import { ButtonRow } from "@/shared/components/ui/ButtonRow";
import { Stack } from "@/shared/components/ui/Layout";
import { Overline } from "@/shared/components/ui/Overline";
import { ErrorText, MutedText } from "@/shared/components/ui/Text";
import { Textarea } from "@/shared/components/ui/textarea";
import { Link } from "@/shared/router";

import { READABLE_DOCUMENTS } from "../api/importPlan";

export function PasteField({
  value,
  onChange,
  disabled,
}: {
  disabled: boolean;
  onChange: (text: string) => void;
  value: string;
}) {
  return (
    <Stack as="label" gap={2}>
      <Overline level="span">Paste the plan</Overline>
      <Textarea
        className="min-h-36 p-3"
        disabled={disabled}
        placeholder="Paste the teacher's plan here"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </Stack>
  );
}

export function FileField({
  onPick,
  disabled,
}: {
  disabled: boolean;
  onPick: (event: ChangeEvent<HTMLInputElement>) => void;
}) {
  return (
    <Stack as="label" gap={2}>
      <Overline level="span">Or upload a file</Overline>
      <input
        accept={READABLE_DOCUMENTS}
        aria-label="The plan's file"
        className="text-sm text-muted-foreground"
        disabled={disabled}
        type="file"
        onChange={onPick}
      />
      <MutedText as="span" className="text-muted-foreground/70" size="xs">
        {READABLE_DOCUMENTS.replaceAll(",", "  ")}
      </MutedText>
    </Stack>
  );
}

/** What the import button says, whether it works or waits, and why the last import failed. */
export type ImportState = { disabled: boolean; errorMessage: null | string; isPending: boolean; label: string; };

/** The import button, a way out when there is one, and why an import failed. */
export function ImportActions({
  state,
  onImport,
  cancelHref,
}: {
  cancelHref?: string;
  onImport: () => void;
  state: ImportState;
}) {
  const { label, isPending, disabled, errorMessage } = state;
  return (
    <ButtonRow spacing="wrapping">
      <Button disabled={disabled} isLoading={isPending} onClick={onImport}>
        {label}
      </Button>
      {cancelHref && (
        <Link className={buttonVariants({ variant: "ghost" })} href={cancelHref}>
          Cancel
        </Link>
      )}
      {errorMessage && (
        <ErrorText as="span" role="alert" size="xs">
          {errorMessage}
        </ErrorText>
      )}
    </ButtonRow>
  );
}
