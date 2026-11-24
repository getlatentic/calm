import { Button } from "@/shared/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog";

import { ChoiceDialog } from "./ChoiceDialog";

const HELPED = [
  { value: "yes", label: "Yes" },
  { value: "somewhat", label: "A little" },
  { value: "no", label: "No" },
] as const;

/** Asks, once, whether the support the learner chose helped, so later suggestions fit them. */
export function ReflectionDialog({ summary, onSubmit }: { summary: string; onSubmit: (helped: "yes" | "somewhat" | "no") => void }) {
  return <ChoiceDialog testId="reflection" title="Did that help?" description={summary} choices={HELPED} submitLabel="Save" onSubmit={onSubmit} />;
}

/** The short pause the noticing support asks for. The learner says when they have taken it. */
export function NoticingDialog({ label, body, onDone }: { label: string; body: string; onDone: () => void }) {
  return (
    <Dialog open onOpenChange={() => {}}>
      <DialogContent data-testid="noticing" showCloseButton={false} className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{label}</DialogTitle>
          <DialogDescription>{body}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button onClick={onDone}>I am ready to carry on</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** The break the learner asked to be offered about this far into a note. Taking it pauses the camera. */
export function BreakDialog({ afterMs, onChoose }: { afterMs: number; onChoose: (choice: "take_break" | "keep_going") => void }) {
  const minutes = Math.max(1, Math.round(afterMs / 60_000));
  return (
    <Dialog open onOpenChange={() => {}}>
      <DialogContent data-testid="break-offer" showCloseButton={false} className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Time for a short break?</DialogTitle>
          <DialogDescription>
            You asked for a break about {minutes} {minutes === 1 ? "minute" : "minutes"} into a note. Taking one pauses the camera until you resume.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={() => onChoose("keep_going")}>
            Keep going
          </Button>
          <Button onClick={() => onChoose("take_break")}>Take a short break</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
