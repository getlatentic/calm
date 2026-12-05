import { Button } from "@/shared/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog";

import { useFocusChoice } from "../hooks/useFocusChoice";
import { AdultConsent, Eyebrow, SourceOption, SourceOptions } from "./FocusChoiceParts";

type Props = {
  open: boolean;
  onClose: () => void;
  onCamera: () => void;
  onRecorded: () => void;
  onWithout: () => void;
}

/**
 * How focus support follows the learner's eyes: the live camera (the default, adults only), a
 * recorded gaze, or no focus support at all. "Start studying" is never a dead button: pressed
 * before the adult box is ticked, it points to the box.
 */
export function FocusChoiceDialog({ open, onClose, onCamera, onRecorded, onWithout }: Props) {
  const focus = useFocusChoice({ onClose, onCamera, onRecorded });

  return (
    <Dialog open={open} onOpenChange={focus.changeOpen}>
      <DialogContent data-testid="focus-choice" className="sm:max-w-lg">
        <DialogHeader className="items-start gap-1.5">
          <Eyebrow>Before you start</Eyebrow>
          <DialogTitle className="text-xl leading-tight">There are two ways in which you can track your gaze.</DialogTitle>
        </DialogHeader>

        <SourceOptions>
          {focus.choices.map((option) => (
            <SourceOption key={option.source} option={option} onSelect={() => focus.pick(option.source)} />
          ))}
        </SourceOptions>

        {focus.isCamera && <AdultConsent adult={focus.adult} missing={focus.missingTick} onChange={focus.setAdult} />}

        <DialogFooter className="sm:justify-between">
          <Button variant="ghost" onClick={onWithout} data-testid="focus-without">
            Study without focus support
          </Button>
          <Button onClick={focus.start} data-testid="focus-start">
            Start studying
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
