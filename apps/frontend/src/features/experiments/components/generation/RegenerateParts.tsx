import { Button } from "@/shared/components/ui/button";

/** The quiet link that starts a re-generation. */
export function RegenerateLink({ onAsk }: { onAsk: () => void }) {
  return (
    <Button
      variant="link"
      size="sm"
      className="h-auto px-0 text-xs font-normal text-muted-foreground underline hover:text-foreground"
      onClick={onAsk}
    >
      Re-generate (replaces current)
    </Button>
  );
}

/** The question that stands in the link's place until the replace is confirmed or cancelled. */
export function ReplaceQuestion({ onConfirm, onCancel }: { onConfirm: () => void; onCancel: () => void }) {
  return (
    <span className="inline-flex items-center gap-2 text-xs text-muted-foreground">
      Replace the current generation?
      <Button
        variant="link"
        size="sm"
        className="h-auto px-0 text-xs font-semibold text-destructive"
        onClick={onConfirm}
      >
        Re-generate
      </Button>
      <Button
        variant="link"
        size="sm"
        className="h-auto px-0 text-xs font-normal text-inherit"
        onClick={onCancel}
      >
        Cancel
      </Button>
    </span>
  );
}
