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
  value: string;
  onChange: (text: string) => void;
  disabled: boolean;
}) {
  return (
    <Stack gap={2} as="label">
      <Overline level="span">Paste the plan</Overline>
      <Textarea
        className="min-h-36 p-3"
        placeholder="Paste the teacher's plan here"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled}
      />
    </Stack>
  );
}

export function FileField({
  onPick,
  disabled,
}: {
  onPick: (event: ChangeEvent<HTMLInputElement>) => void;
  disabled: boolean;
}) {
  return (
    <Stack gap={2} as="label">
      <Overline level="span">Or upload a file</Overline>
      <input
        type="file"
        accept={READABLE_DOCUMENTS}
        aria-label="The plan's file"
        className="text-sm text-muted-foreground"
        disabled={disabled}
        onChange={onPick}
      />
      <MutedText as="span" size="xs" className="text-muted-foreground/70">
        {READABLE_DOCUMENTS.replaceAll(",", "  ")}
      </MutedText>
    </Stack>
  );
}

/** What the import button says, whether it works or waits, and why the last import failed. */
export type ImportState = { label: string; isPending: boolean; disabled: boolean; errorMessage: string | null };

/** The import button, a way out when there is one, and why an import failed. */
export function ImportActions({
  state,
  onImport,
  cancelHref,
}: {
  state: ImportState;
  onImport: () => void;
  cancelHref?: string;
}) {
  const { label, isPending, disabled, errorMessage } = state;
  return (
    <ButtonRow spacing="wrapping">
      <Button isLoading={isPending} disabled={disabled} onClick={onImport}>
        {label}
      </Button>
      {cancelHref && (
        <Link href={cancelHref} className={buttonVariants({ variant: "ghost" })}>
          Cancel
        </Link>
      )}
      {errorMessage && (
        <ErrorText as="span" size="xs" role="alert">
          {errorMessage}
        </ErrorText>
      )}
    </ButtonRow>
  );
}
