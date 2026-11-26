import { Controller, useForm, useWatch } from "react-hook-form";
import type { GazeQuality, SessionState } from "@calm/attention";
import { EyeIcon, HandIcon, PlayCircleIcon, ShieldCheckIcon, SproutIcon } from "lucide-react";

import { Button } from "@/shared/components/ui/button";
import { Checkbox } from "@/shared/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog";
import { Label } from "@/shared/components/ui/label";
import type { CameraSetup } from "@/shared/hooks/attention/useCameraSetup";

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
  /** The camera is on and calibrated, sample gaze is chosen, or the learner chose neither. */
  ready: { sensor: SessionState["sensor"]["kind"]; quality: GazeQuality } | null;
  onUseCamera: () => void;
  onSampleGaze: () => void;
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

function Promises() {
  return (
    <ul className="grid gap-2.5">
      {PROMISES.map(({ icon: Icon, text }) => (
        <li key={text} className="flex items-start gap-2.5 text-sm text-ink-2">
          <Icon className="mt-0.5 size-4 shrink-0 text-accent-deep" aria-hidden />
          {text}
        </li>
      ))}
    </ul>
  );
}

/**
 * Opt-in setup for learning support. The learner chooses whether to use the camera at all, confirms
 * they are an adult before it is turned on, calibrates it, and starts. Without the camera the agent
 * still offers thought checks, support, breaks and suggestions; sample gaze shows the camera path
 * with a labelled recording instead.
 */
function readyCopy(ready: NonNullable<Props["ready"]>): string {
  if (ready.sensor === "camera") return QUALITY_COPY[ready.quality];
  if (ready.sensor === "replay") return "Sample gaze plays a recording, not your camera: it reads the note, looks away for half a minute, then comes back. Watch the chat for the check-in.";
  return "The camera is off. You can still use thought checks and your own reports.";
}

export function AttentionSetupDialog({ open, setup, ready, onUseCamera, onSampleGaze, onCalibrate, onSkipCamera, onRetryCamera, onStart, onCancel }: Props) {
  const { control } = useForm({ defaultValues: { adult: false } });
  const adult = useWatch({ control, name: "adult" });
  const choosing = setup.step === "off" && ready === null;

  return (
    <Dialog open={open && setup.step !== "calibrating"} onOpenChange={(next) => !next && onCancel()}>
      <DialogContent data-testid="attention-setup" className="sm:max-w-md">
        <DialogHeader className="items-start gap-3">
          <span className="grid size-10 place-items-center rounded-full bg-accent-soft text-accent-deep" aria-hidden>
            <SproutIcon className="size-5" />
          </span>
          <DialogTitle className="text-lg leading-tight">Set up learning support</DialogTitle>
          <DialogDescription>An optional helper that notices when your attention may have drifted and offers a way back.</DialogDescription>
        </DialogHeader>

        {choosing ? <Promises /> : null}

        {choosing ? (
          <Controller
            control={control}
            name="adult"
            render={({ field }) => (
              <Label className="items-start gap-2 rounded-lg border border-line p-3 text-sm font-normal text-ink-2 has-data-checked:border-accent has-data-checked:bg-accent-soft">
                <Checkbox checked={field.value} onCheckedChange={(value) => field.onChange(value === true)} />
                <span>I am 18 or older and I agree to use my camera for this.</span>
              </Label>
            )}
          />
        ) : null}

        <CameraStep setup={setup} onCalibrate={onCalibrate} />

        {ready !== null ? <p className="text-sm text-ink-2">{readyCopy(ready)}</p> : null}

        {choosing ? (
          <button type="button" onClick={onSampleGaze} className="flex items-start gap-2.5 rounded-lg border border-dashed border-line-2 p-3 text-left text-sm hover:bg-sunken" data-testid="sample-gaze">
            <PlayCircleIcon className="mt-0.5 size-4 shrink-0 text-accent-deep" aria-hidden />
            <span>
              <span className="font-medium text-ink">No camera? Try it with sample gaze.</span>
              <span className="block text-ink-2">A recorded look-away shows how the helper notices and checks in.</span>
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
              <Button disabled={!adult} onClick={onUseCamera}>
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
