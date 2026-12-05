import { Button } from "@/shared/components/ui/button";

import { SaveFooter } from "./ratingSave";

const OPEN_NEXT_BUTTON = { size: "sm", type: "button", variant: "outline" } as const;

type RatingSaveControlsProps = {
  footer: SaveFooter;
  canSave: boolean;
  isSaving: boolean;
  onSaveAndOpenNext: () => void;
};

/** The save status line and the save or open-next buttons that follow it. */
export function RatingSaveControls({
  footer,
  canSave,
  isSaving,
  onSaveAndOpenNext,
}: RatingSaveControlsProps) {
  const cannotSave = !canSave;
  return (
    <>
      <p className="text-sm text-muted-foreground">{footer.status}</p>
      <div className="flex flex-wrap items-center justify-end gap-2">
        {footer.showSave && (
          <Button disabled={cannotSave} isLoading={isSaving} size="sm" type="submit">
            {footer.saveLabel}
          </Button>
        )}
        {footer.showNext && (
          <Button
            disabled={cannotSave}
            isLoading={isSaving}
            onClick={onSaveAndOpenNext}
            {...OPEN_NEXT_BUTTON}
          >
            Open next revision note
          </Button>
        )}
      </div>
    </>
  );
}
