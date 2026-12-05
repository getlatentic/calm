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
  status: string;
  noChanges: boolean;
  isSaving: boolean;
  onCancel: () => void;
  onSave: () => void;
}) {
  return (
    <StickyBar status={status}>
      <TextButton tone="cancel" onClick={onCancel}>
        Cancel
      </TextButton>
      <Button isLoading={isSaving} disabled={noChanges} onClick={onSave}>
        Save edits
      </Button>
    </StickyBar>
  );
}
