import type { CameraSetup } from "@/shared/hooks/attention/useCameraSetup";

import { Button } from "@/shared/components/ui/button";
import { assertNever } from "@/shared/lib/assertNever";

const FAILURE_COPY = {
  denied: "The camera was blocked. Allow it in your browser's site settings, then try again, or continue without it.",
  no_camera: "No camera was found. You can continue without it.",
  failed: "The camera could not start. You can try again, or continue without it.",
  timeout: "The camera took too long to start. You can try again, or continue without it.",
} as const;

/**
 * What the camera step of setup shows: a status line, and the action that moves it along. Nothing
 * here is shown until the learner has said they are an adult and chosen to use the camera.
 */
export function CameraStep({ setup, onCalibrate }: { onCalibrate: () => void; setup: CameraSetup }) {
  switch (setup.step) {
    case "calibrating":
    case "off":
      return null;
    case "failed":
      return (
        <p className="text-danger-ink text-sm" role="alert">
          {FAILURE_COPY[setup.reason]}
        </p>
      );
    case "ready":
      return (
        <div className="flex flex-col gap-2">
          <p className="text-success-ink text-sm" role="status">
            Camera on. Calibrate so gaze check-ins can work, which takes about a minute.
          </p>
          <Button onClick={onCalibrate}>Calibrate</Button>
        </div>
      );
    case "starting":
      return (
        <p className="text-ink-2 text-sm" role="status">
          Starting the camera. Your browser may ask you to allow it. The first start downloads the face model and can
          take a little while.
        </p>
      );
    default:
      return assertNever(setup);
  }
}
