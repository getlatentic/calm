import { Button } from "@/shared/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog";

/** A yes-or-no question about one action; it is shut while there is no question. */
export function ConfirmDialog({
  question,
  onConfirm,
  onDismiss,
  keepLabel = "No, keep it",
  confirmLabel = "Yes, cancel it",
}: {
  confirmLabel?: string;
  keepLabel?: string;
  onConfirm: () => void;
  onDismiss: () => void;
  question: null | string;
}) {
  const isOpen = question !== null;
  const closeWhenShut = (open: boolean) => {
    if (!open) {
      onDismiss();
    }
  };
  return (
    <Dialog open={isOpen} onOpenChange={closeWhenShut}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{question}</DialogTitle>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={onDismiss}>
            {keepLabel}
          </Button>
          <Button variant="destructive" onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
