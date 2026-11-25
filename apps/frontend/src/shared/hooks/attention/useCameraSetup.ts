import { useEffect, useRef, useState } from "react";
import type { GazeQuality, Session } from "@calm/attention";

import { CameraError, WebGazerSensor, type CameraFailure } from "@/shared/lib/gaze/webgazerSensor";

/** Where camera setup stands. */
export type CameraSetup =
  | { step: "off" }
  | { step: "starting" }
  | { step: "ready" }
  | { step: "calibrating" }
  | { step: "failed"; reason: CameraFailure };

/** How well a calibration went: the quality that decides whether gaze check-ins may run, and its error. */
export interface CalibrationResult {
  quality: GazeQuality;
  meanErrorPx: number | null;
}

const POINTS = 9;

/**
 * Turns the learner's camera on and calibrates it, then hands the sensor to the session. The sensor
 * is stopped if the learner leaves before the session takes it over.
 */
export function useCameraSetup(session: Session): {
  setup: CameraSetup;
  sensor: WebGazerSensor | null;
  start(): Promise<void>;
  startCalibration(): void;
  finishCalibration(result: CalibrationResult): void;
  cancelCalibration(): void;
} {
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

  const start = async () => {
    const next = new WebGazerSensor();
    current.current = next;
    setSetup({ step: "starting" });
    try {
      await next.start();
      setSensor(next);
      setSetup({ step: "ready" });
    } catch (error) {
      current.current = null;
      setSetup({ step: "failed", reason: error instanceof CameraError ? error.reason : "failed" });
    }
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
  };
}
