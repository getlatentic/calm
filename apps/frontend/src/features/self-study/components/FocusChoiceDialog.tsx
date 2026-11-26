import { useState } from "react";

import { Button } from "@/shared/components/ui/button";
import { Checkbox } from "@/shared/components/ui/checkbox";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog";
import { Label } from "@/shared/components/ui/label";
import { cn } from "@/shared/lib/utils";

type Source = "camera" | "recorded";

const OPTIONS: { source: Source; title: string; body: string }[] = [
  {
    source: "camera",
    title: "Live camera",
    body: "It estimates the part of the lesson on which you’re looking and thus it may detect if you’re gazing elsewhere. It only uses these numbers, on this device, and doesn’t save any video. Only for adults.",
  },
  {
    source: "recorded",
    title: "Recorded gaze",
    body: "It replays a recorded session of someone looking at the lesson and gazing elsewhere. Your camera stays off.",
  },
];

interface Props {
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
  const [source, setSource] = useState<Source>("camera");
  const [adult, setAdult] = useState(false);
  const [nudged, setNudged] = useState(false);
  const missingTick = source === "camera" && nudged && !adult;

  const start = () => {
    if (source === "recorded") return onRecorded();
    if (adult) return onCamera();
    setNudged(true);
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent data-testid="focus-choice" className="sm:max-w-lg">
        <DialogHeader className="items-start gap-1.5">
          <p className="text-xs font-medium text-accent-deep">Before you start</p>
          <DialogTitle className="text-xl leading-tight">There are two ways in which you can track your gaze.</DialogTitle>
        </DialogHeader>

        <div role="radiogroup" aria-label="How to track your gaze" className="grid gap-2.5">
          {OPTIONS.map((option) => (
            <button
              key={option.source}
              type="button"
              role="radio"
              aria-checked={source === option.source}
              onClick={() => setSource(option.source)}
              data-testid={`focus-${option.source}`}
              className={cn(
                "flex items-start gap-3 rounded-xl border p-3.5 text-left transition-colors outline-none focus-visible:ring-3 focus-visible:ring-accent/50",
                source === option.source ? "border-accent bg-accent-soft" : "border-line hover:bg-sunken",
              )}
            >
              <span
                className={cn("mt-0.5 size-4 shrink-0 rounded-full border bg-surface", source === option.source ? "border-[5px] border-accent-deep" : "border-line-2")}
                aria-hidden
              />
              <span className="grid gap-0.5">
                <span className="flex items-center gap-2 font-semibold text-ink">
                  {option.title}
                  {option.source === "camera" ? <span className="rounded-full bg-accent-deep px-2 py-px text-[11px] font-medium text-white">Default</span> : null}
                </span>
                <span className="text-[13px] text-ink-2">{option.body}</span>
              </span>
            </button>
          ))}
        </div>

        {source === "camera" ? (
          <div className="grid gap-1.5">
            <Label
              className={cn(
                "items-start gap-2 rounded-lg border p-3 text-sm font-normal text-ink-2 has-data-checked:border-accent has-data-checked:bg-accent-soft",
                missingTick ? "border-warning bg-warning-tint" : "border-line",
              )}
            >
              <Checkbox checked={adult} onCheckedChange={(value) => setAdult(value === true)} aria-describedby={missingTick ? "focus-adult-hint" : undefined} data-testid="focus-adult" />
              <span>I am 18 or older and I agree to use my camera for this.</span>
            </Label>
            {missingTick ? (
              <p id="focus-adult-hint" role="alert" className="px-1 text-[13px] font-semibold text-warning-ink">
                ↑ Tick this first
              </p>
            ) : null}
          </div>
        ) : null}

        <DialogFooter className="sm:justify-between">
          <Button variant="ghost" onClick={onWithout} data-testid="focus-without">
            Study without focus support
          </Button>
          <Button onClick={start} data-testid="focus-start">
            Start studying
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
