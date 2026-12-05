import { expect, it } from "vitest";

import { readyCopy } from "./setupCopy";

it("says how well the camera was calibrated when the camera is on", () => {
  expect(readyCopy({ sensor: "camera", quality: "valid" })).toContain("calibrated");
  expect(readyCopy({ sensor: "camera", quality: "poor" })).toContain("not accurate enough");
});

it("says the recording is not the camera when recorded gaze is chosen", () => {
  expect(readyCopy({ sensor: "replay", quality: "missing" })).toContain("not your camera");
});

it("says the camera is off otherwise, whatever the quality", () => {
  expect(readyCopy({ sensor: "none", quality: "declined" })).toContain("The camera is off");
});
