import { Button } from "@/shared/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog";

import { useFocusChoice } from "../hooks/useFocusChoice";
import { AdultConsent, Eyebrow, SourceOption, SourceOptions } from "./FocusChoiceParts";

type Props = {
  onCamera: () => void;
  onClose: () => void;
  onRecorded: () => void;
  onWithout: () => void;
  open: boolean;
};

/**
 * How focus support follows the learner's eyes: the live camera (the default, adults only), a
 * recorded gaze, or no focus support at all. "Start studying" is never a dead button: pressed
 * before the adult box is ticked, it points to the box.
 */
export function FocusChoiceDialog({ open, onClose, onCamera, onRecorded, onWithout }: Props) {
  const focus = useFocusChoice({ onClose, onCamera, onRecorded });

  return (
    <Dialog open={open} onOpenChange={focus.changeOpen}>
      <DialogContent className="sm:max-w-lg" data-testid="focus-choice">
        <DialogHeader className="items-start gap-1.5">
          <Eyebrow>Before you start</Eyebrow>
          <DialogTitle className="text-xl leading-tight">
            There are two ways in which you can track your gaze.
          </DialogTitle>
        </DialogHeader>

        <SourceOptions>
          {focus.choices.map((option) => (
            <SourceOption key={option.source} option={option} onSelect={() => focus.pick(option.source)} />
          ))}
        </SourceOptions>

        {focus.isCamera && <AdultConsent adult={focus.adult} missing={focus.missingTick} onChange={focus.setAdult} />}

        <DialogFooter className="sm:justify-between">
          <Button data-testid="focus-without" variant="ghost" onClick={onWithout}>
            Study without focus support
          </Button>
          <Button data-testid="focus-start" onClick={focus.start}>
            Start studying
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
