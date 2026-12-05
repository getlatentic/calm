/** Why the camera could not start. */
export type CameraFailure = "denied" | "failed" | "no_camera" | "timeout";

/** The camera could not be started; `reason` says why in terms a learner can act on. */
export class CameraError extends Error {
  constructor(
    readonly reason: CameraFailure,
    message: string,
  ) {
    super(message);
  }
}

/** Reads a failure from the camera or its loader into the reason a learner can act on. */
export function failureOf(error: unknown): CameraError {
  if (error instanceof CameraError) {
    return error;
  }
  const name = error instanceof DOMException || error instanceof Error ? error.name : "";
  const message = error instanceof Error ? error.message : String(error);
  if (name === "NotAllowedError" || name === "SecurityError") {
    return new CameraError("denied", message);
  }
  if (name === "NotFoundError" || name === "OverconstrainedError") {
    return new CameraError("no_camera", message);
  }
  return new CameraError("failed", message);
}
