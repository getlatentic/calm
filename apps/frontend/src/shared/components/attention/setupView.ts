import type { CameraSetup } from "@/shared/hooks/attention/useCameraSetup";

import { readyCopy, type SetupReady } from "./setupCopy";

/** What the setup dialog shows, decided from where the camera setup has got to. */
export function setupView(input: { open: boolean; ready: null | SetupReady; step: CameraSetup["step"]; }) {
  const { open, step, ready } = input;
  return {
    dialogOpen: open && step !== "calibrating",
    choosing: step === "off" && ready === null,
    failed: step === "failed",
    isReady: ready !== null,
    summary: ready === null ? "" : readyCopy(ready),
  };
}
