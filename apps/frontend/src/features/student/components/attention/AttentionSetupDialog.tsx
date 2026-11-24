import { Controller, useForm, useWatch } from "react-hook-form";
import type { GazeQuality } from "@calm/attention";

import { Button } from "@/shared/components/ui/button";
import { Checkbox } from "@/shared/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog";
import { Label } from "@/shared/components/ui/label";
import type { CameraSetup } from "@/features/student/hooks/useCameraSetup";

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
  /** The camera is on and calibrated, or the learner chose to go without it. */
  ready: { camera: boolean; quality: GazeQuality } | null;
  onUseCamera: () => void;
  onCalibrate: () => void;
  onSkipCamera: () => void;
  onStart: () => void;
  onCancel: () => void;
}

/**
 * Opt-in setup for learning support. The learner chooses whether to use the camera at all, confirms
 * they are an adult before it is turned on, calibrates it, and starts. Without the camera the agent
 * still offers thought checks, support, breaks and suggestions.
 */
export function AttentionSetupDialog({ open, setup, ready, onUseCamera, onCalibrate, onSkipCamera, onStart, onCancel }: Props) {
  const { control } = useForm({ defaultValues: { adult: false } });
  const adult = useWatch({ control, name: "adult" });
  const choosing = setup.step === "off" && ready === null;

  return (
    <Dialog open={open && setup.step !== "calibrating"} onOpenChange={(next) => !next && onCancel()}>
      <DialogContent data-testid="attention-setup" className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Set up learning support</DialogTitle>
          <DialogDescription>
            Optional help that notices when your attention may have drifted and offers a way back. It never judges what you are thinking, and you can stop at any time.
          </DialogDescription>
        </DialogHeader>

        {choosing ? (
          <div className="flex flex-col gap-3 text-sm text-ink-2">
            <p>
              With the camera on, your browser estimates where you are looking and how your head is turned. Only those numbers are used, on this device. No picture or video is stored or sent anywhere.
            </p>
            <Controller
              control={control}
              name="adult"
              render={({ field }) => (
                <Label className="items-start gap-2">
                  <Checkbox checked={field.value} onCheckedChange={(value) => field.onChange(value === true)} />
                  <span>I am 18 or older and I agree to use my camera for this.</span>
                </Label>
              )}
            />
          </div>
        ) : null}

        <CameraStep setup={setup} onCalibrate={onCalibrate} />

        {ready !== null ? <p className="text-sm text-ink-2">{ready.camera ? QUALITY_COPY[ready.quality] : "The camera is off. You can still use thought checks and your own reports."}</p> : null}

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
          {ready !== null ? <Button onClick={onStart}>Start reading</Button> : null}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
