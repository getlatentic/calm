import { Button } from "@/shared/components/ui/button";

/** The quiet link that starts a re-generation. */
export function RegenerateLink({ onAsk }: { onAsk: () => void }) {
  return (
    <Button
      className="h-auto px-0 text-xs font-normal text-muted-foreground underline hover:text-foreground"
      size="sm"
      variant="link"
      onClick={onAsk}
    >
      Re-generate (replaces current)
    </Button>
  );
}

/** The question that stands in the link's place until the replace is confirmed or cancelled. */
export function ReplaceQuestion({ onConfirm, onCancel }: { onCancel: () => void; onConfirm: () => void; }) {
  return (
    <span className="inline-flex items-center gap-2 text-xs text-muted-foreground">
      Replace the current generation?
      <Button
        className="h-auto px-0 text-xs font-semibold text-destructive"
        size="sm"
        variant="link"
        onClick={onConfirm}
      >
        Re-generate
      </Button>
      <Button
        className="h-auto px-0 text-xs font-normal text-inherit"
        size="sm"
        variant="link"
        onClick={onCancel}
      >
        Cancel
      </Button>
    </span>
  );
}
