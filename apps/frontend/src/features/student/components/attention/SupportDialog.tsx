import type { SupportOption } from "@calm/attention";

import { Button } from "@/shared/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog";

/**
 * What the learner can do next, after saying their attention drifted. Every option is something in
 * the note itself, one is marked as the likely help, and carrying on is always there.
 */
export function SupportDialog({ options, onChoose }: { options: readonly SupportOption[]; onChoose: (option: SupportOption) => void }) {
  return (
    <Dialog open onOpenChange={() => {}}>
      <DialogContent data-testid="support-options" showCloseButton={false} className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>What would you like to do next?</DialogTitle>
          <DialogDescription>Pick what feels useful. You can always carry on.</DialogDescription>
        </DialogHeader>
        <ul className="grid gap-2">
          {options.map((option) => (
            <li key={`${option.support}-${option.actionId ?? "none"}`}>
              <Button variant="outline" className="h-auto w-full flex-col items-start gap-0 py-2 text-left whitespace-normal" onClick={() => onChoose(option)}>
                <span className="font-medium text-ink">
                  {option.title}
                  {option.recommended ? <span className="ml-2 rounded-full bg-accent-soft px-2 py-0.5 text-xs text-accent-deep">Suggested</span> : null}
                </span>
                <span className="text-xs font-normal text-ink-2">{option.detail}</span>
              </Button>
            </li>
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  );
}
