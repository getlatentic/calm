import { useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import type { GazeQuality, SessionState } from "@calm/attention";
import { ChevronRightIcon, EyeIcon, HandIcon, PlayCircleIcon, ShieldCheckIcon, SproutIcon } from "lucide-react";

import { Button } from "@/shared/components/ui/button";
import { Checkbox } from "@/shared/components/ui/checkbox";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/shared/components/ui/collapsible";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog";
import { Label } from "@/shared/components/ui/label";
import type { CameraSetup } from "@/shared/hooks/attention/useCameraSetup";
import { cn } from "@/shared/lib/utils";

import { CameraStep } from "./CameraStep";

const QUALITY_COPY: Record<GazeQuality, string> = {
  valid: "Gaze tracking is calibrated, so optional gaze check-ins can run.",
  poor: "Gaze tracking was not accurate enough, so gaze check-ins stay off. Thought checks and your own reports still work.",
  missing: "Gaze tracking could not be calibrated, so gaze check-ins stay off.",
  declined: "Gaze tracking is off.",
};

interface Props {
  open: boolean;
  setup: CameraSetup;
  /** The camera is on and calibrated, recorded gaze is chosen, or the learner chose neither. */
  ready: { sensor: SessionState["sensor"]["kind"]; quality: GazeQuality } | null;
  onUseCamera: () => void;
  onRecordedGaze: () => void;
  onCalibrate: () => void;
  onSkipCamera: () => void;
  onRetryCamera: () => void;
  onStart: () => void;
  onCancel: () => void;
}

const PROMISES = [
  { icon: EyeIcon, text: "With the camera on, your browser estimates where you are looking and how your head is turned. Only those numbers are used, on this device." },
  { icon: ShieldCheckIcon, text: "No picture or video is stored or sent anywhere. It never judges what you are thinking." },
  { icon: HandIcon, text: "You choose what to do next, and you can pause or stop at any time." },
] as const;

/** The details behind the one-line promise, for anyone who wants them. */
function HowItWorks() {
  return (
    <Collapsible>
      <CollapsibleTrigger className="group inline-flex items-center gap-1 text-[13px] font-medium text-accent-deep hover:underline">
        How it works
        <ChevronRightIcon className="size-3.5 transition-transform group-data-panel-open:rotate-90" aria-hidden />
      </CollapsibleTrigger>
      <CollapsibleContent>
        <ul className="grid gap-2.5 pt-3">
          {PROMISES.map(({ icon: Icon, text }) => (
            <li key={text} className="flex items-start gap-2.5 text-sm text-ink-2">
              <Icon className="mt-0.5 size-4 shrink-0 text-accent-deep" aria-hidden />
              {text}
            </li>
          ))}
        </ul>
      </CollapsibleContent>
    </Collapsible>
  );
}

/**
 * Opt-in setup for learning support. The learner chooses whether to use the camera at all, confirms
 * they are an adult before it is turned on, calibrates it, and starts. Without the camera the agent
 * still offers thought checks, support, breaks and suggestions; recorded gaze shows the camera path
 * with a labelled recording instead. The choice comes after one line; the details are behind "How
 * it works". "Use my camera" is never a dead button: pressed before the box is ticked, it points
 * to the box.
 */
function readyCopy(ready: NonNullable<Props["ready"]>): string {
  if (ready.sensor === "camera") return QUALITY_COPY[ready.quality];
  if (ready.sensor === "replay") return "This plays a recording, not your camera: it reads the note, looks away for half a minute, then comes back. Watch the chat for the check-in.";
  return "The camera is off. You can still use thought checks and your own reports.";
}

export function AttentionSetupDialog({ open, setup, ready, onUseCamera, onRecordedGaze, onCalibrate, onSkipCamera, onRetryCamera, onStart, onCancel }: Props) {
  const { control, setFocus } = useForm({ defaultValues: { adult: false } });
  const adult = useWatch({ control, name: "adult" });
  const [nudged, setNudged] = useState(false);
  const choosing = setup.step === "off" && ready === null;
  const missingTick = nudged && !adult;
  const useCamera = () => {
    if (adult) return onUseCamera();
    setNudged(true);
    setFocus("adult");
  };

  return (
    <Dialog open={open && setup.step !== "calibrating"} onOpenChange={(next) => !next && onCancel()}>
      <DialogContent data-testid="attention-setup" className="sm:max-w-md">
        <DialogHeader className="items-start gap-3">
          <span className="grid size-10 place-items-center rounded-full bg-accent-soft text-accent-deep" aria-hidden>
            <SproutIcon className="size-5" />
          </span>
          <DialogTitle className="text-lg leading-tight">Set up learning support</DialogTitle>
          <DialogDescription className="text-[15px] text-ink">Your camera checks where you’re looking. No video is saved.</DialogDescription>
        </DialogHeader>

        {choosing ? <HowItWorks /> : null}

        {choosing ? (
          <Controller
            control={control}
            name="adult"
            render={({ field }) => (
              <div className="grid gap-1.5">
                <Label
                  className={cn(
                    "items-start gap-2 rounded-lg border p-3 text-sm font-normal text-ink-2 has-data-checked:border-accent has-data-checked:bg-accent-soft",
                    missingTick ? "border-warning bg-warning-tint" : "border-line",
                  )}
                >
                  <Checkbox
                    ref={field.ref}
                    checked={field.value}
                    onCheckedChange={(value) => field.onChange(value === true)}
                    aria-describedby={missingTick ? "adult-hint" : undefined}
                  />
                  <span>I am 18 or older and I agree to use my camera for this.</span>
                </Label>
                {missingTick ? (
                  <p id="adult-hint" role="alert" className="px-1 text-[13px] font-semibold text-warning-ink">
                    ↑ Tick this first
                  </p>
                ) : null}
              </div>
            )}
          />
        ) : null}

        <CameraStep setup={setup} onCalibrate={onCalibrate} />

        {ready !== null ? <p className="text-sm text-ink-2">{readyCopy(ready)}</p> : null}

        {choosing ? (
          <button type="button" onClick={onRecordedGaze} className="flex items-start gap-2.5 rounded-lg border border-dashed border-line-2 p-3 text-left text-sm hover:bg-sunken" data-testid="recorded-gaze">
            <PlayCircleIcon className="mt-0.5 size-4 shrink-0 text-accent-deep" aria-hidden />
            <span>
              <span className="font-medium text-ink">No camera? Watch recorded gaze.</span>
              <span className="block text-ink-2">A recording looks away so you can see a check-in.</span>
            </span>
          </button>
        ) : null}

        <DialogFooter>
          <Button variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
          {choosing ? (
            <>
              <Button variant="outline" onClick={onSkipCamera}>
                Continue without camera
              </Button>
              <Button onClick={useCamera} data-testid="use-camera">
                Use my camera
              </Button>
            </>
          ) : null}
          {setup.step === "failed" ? (
            <>
              <Button variant="outline" onClick={onSkipCamera}>
                Continue without camera
              </Button>
              <Button onClick={onRetryCamera}>Try again</Button>
            </>
          ) : null}
          {ready !== null ? <Button onClick={onStart}>Start reading</Button> : null}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
