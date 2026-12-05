import { useEffect, useRef, useState } from "react";
import type { GazeQuality, Session } from "@calm/attention";

import { CameraError, WebGazerSensor, type CameraFailure } from "@/shared/lib/gaze/webgazerSensor";

/** Where camera setup stands. */
export type CameraSetup =
  | { step: "off" }
  | { step: "starting" }
  | { step: "ready" }
  | { step: "calibrating" }
  | { step: "failed"; reason: CameraFailure; cause: unknown };

/** How well a calibration went: the quality that decides whether gaze check-ins may run, and its error. */
export type CalibrationResult = {
  quality: GazeQuality;
  meanErrorPx: number | null;
}

const POINTS = 9;

/** What the learner is told is the plain reason; the cause is kept for whoever debugs it. */
function failedSetup(error: unknown): CameraSetup {
  return { step: "failed", reason: error instanceof CameraError ? error.reason : "failed", cause: error };
}

/** Null when the camera started, else the failed setup. */
async function tryStart(sensor: WebGazerSensor): Promise<CameraSetup | null> {
  try {
    await sensor.start();
    return null;
  } catch (error) {
    return failedSetup(error);
  }
}

type CameraSetupHandle = {
  setup: CameraSetup;
  sensor: WebGazerSensor | null;
  start(): Promise<void>;
  startCalibration(): void;
  finishCalibration(result: CalibrationResult): void;
  cancelCalibration(): void;
  reset(): void;
};

/**
 * Turns the learner's camera on and calibrates it, then hands the sensor to the session. The sensor
 * is stopped if the learner leaves before the session takes it over.
 */
export function useCameraSetup(session: Session): CameraSetupHandle {
  const [setup, setSetup] = useState<CameraSetup>({ step: "off" });
  const [sensor, setSensor] = useState<WebGazerSensor | null>(null);
  const handedOver = useRef(false);
  const current = useRef<WebGazerSensor | null>(null);

  useEffect(
    () => () => {
      if (!handedOver.current) current.current?.stop();
    },
    [],
  );

  // One camera at a time: a second start while one is starting or on would fight it for the feed.
  const start = async () => {
    if (current.current !== null) return;
    const next = new WebGazerSensor();
    current.current = next;
    setSetup({ step: "starting" });
    const failure = await tryStart(next);
    if (current.current !== next) return;
    if (failure === null) {
      setSensor(next);
      setSetup({ step: "ready" });
      return;
    }
    current.current = null;
    setSetup(failure);
  };

  /** Setup was closed: a camera not handed to the session is turned off, and setup starts afresh. */
  const reset = () => {
    if (!handedOver.current) current.current?.stop();
    current.current = null;
    setSensor(null);
    setSetup({ step: "off" });
  };

  const finishCalibration = (result: CalibrationResult) => {
    if (sensor === null) return;
    handedOver.current = true;
    session.useSensor(sensor, { ...result, points: POINTS }, true);
    setSetup({ step: "off" });
  };

  return {
    setup,
    sensor,
    start,
    startCalibration: () => setSetup({ step: "calibrating" }),
    finishCalibration,
    cancelCalibration: () => setSetup({ step: "ready" }),
    reset,
  };
}
