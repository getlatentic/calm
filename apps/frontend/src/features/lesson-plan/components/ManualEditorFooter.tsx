import { Button } from "@/shared/components/ui/button";
import { TextButton } from "@/shared/components/ui/TextButton";

import { StickyBar } from "./StickyBar";

/** How many things changed, with the buttons to cancel or save the edits. */
export function ManualEditorFooter({
  status,
  noChanges,
  isSaving,
  onCancel,
  onSave,
}: {
  isSaving: boolean;
  noChanges: boolean;
  onCancel: () => void;
  onSave: () => void;
  status: string;
}) {
  return (
    <StickyBar status={status}>
      <TextButton tone="cancel" onClick={onCancel}>
        Cancel
      </TextButton>
      <Button disabled={noChanges} isLoading={isSaving} onClick={onSave}>
        Save edits
      </Button>
    </StickyBar>
  );
}
