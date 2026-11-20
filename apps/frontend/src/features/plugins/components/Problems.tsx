import { Alert, AlertDescription, AlertTitle } from "@/shared/components/ui/alert";
import { Button } from "@/shared/components/ui/button";

/** Why the last change to a plugin or a default was refused, until dismissed. */
export function Problems({ title, lines, onClose }: { title: string; lines: string[]; onClose: () => void }) {
  if (lines.length === 0) return null;
  return (
    <Alert variant="destructive" className="shrink-0">
      <AlertTitle>{title}</AlertTitle>
      <AlertDescription>
        <ul className="list-disc space-y-1 pl-5">
          {lines.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </AlertDescription>
      <Button variant="ghost" size="sm" className="absolute top-2 right-2" onClick={onClose}>
        Dismiss
      </Button>
    </Alert>
  );
}
