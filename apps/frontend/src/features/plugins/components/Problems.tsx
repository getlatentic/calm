import { Alert, AlertDescription, AlertTitle } from "@/shared/components/ui/alert";
import { Button } from "@/shared/components/ui/button";

/** Why the last change to a plugin or a default was refused, until dismissed. */
export function Problems({ title, lines, onClose }: { lines: string[]; onClose: () => void; title: string }) {
  if (lines.length === 0) {
    return null;
  }
  return (
    <Alert className="shrink-0" variant="destructive">
      <AlertTitle>{title}</AlertTitle>
      <AlertDescription>
        <ul className="list-disc space-y-1 pl-5">
          {lines.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </AlertDescription>
      <Button className="absolute top-2 right-2" size="sm" variant="ghost" onClick={onClose}>
        Dismiss
      </Button>
    </Alert>
  );
}
