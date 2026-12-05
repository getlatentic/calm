import type { GazeQuality, Session } from "@calm/attention";

import { useEffect, useRef, useState } from "react";

import { CameraError, type CameraFailure, WebGazerSensor } from "@/shared/lib/gaze/webgazerSensor";

/** Where camera setup stands. */
export type CameraSetup =
  | { cause: unknown; reason: CameraFailure; step: "failed" }
  | { step: "calibrating" }
  | { step: "off" }
  | { step: "ready" }
  | { step: "starting" };

/** How well a calibration went: the quality that decides whether gaze check-ins may run, and its error. */
export type CalibrationResult = {
  meanErrorPx: null | number;
  quality: GazeQuality;
};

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

/**
 * The camera this setup has started, and whether the session has taken it over. A camera the
 * session has not taken is turned off when the learner leaves.
 */
function useOwnedCamera() {
  const handedOver = useRef(false);
  const current = useRef<null | WebGazerSensor>(null);

  useEffect(
    () => () => {
      if (!handedOver.current) {
        current.current?.stop();
      }
    },
    [],
  );

  return {
    isEmpty: () => current.current === null,
    claim: (sensor: WebGazerSensor) => {
      current.current = sensor;
    },
    holds: (sensor: WebGazerSensor) => current.current === sensor,
    drop: () => {
      current.current = null;
    },
    /** Turns off a camera not handed to the session, and forgets it. */
    release: () => {
      if (!handedOver.current) {
        current.current?.stop();
      }
      current.current = null;
    },
    handOver: () => {
      handedOver.current = true;
    },
  };
}

type CameraSetupHandle = {
  cancelCalibration(): void;
  finishCalibration(result: CalibrationResult): void;
  reset(): void;
  sensor: null | WebGazerSensor;
  setup: CameraSetup;
  start(): Promise<void>;
  startCalibration(): void;
};

/**
 * Turns the learner's camera on and calibrates it, then hands the sensor to the session. The sensor
 * is stopped if the learner leaves before the session takes it over.
 */
export function useCameraSetup(session: Session): CameraSetupHandle {
  const [setup, setSetup] = useState<CameraSetup>({ step: "off" });
  const [sensor, setSensor] = useState<null | WebGazerSensor>(null);
  const camera = useOwnedCamera();

  // One camera at a time: a second start while one is starting or on would fight it for the feed.
  const start = async () => {
    if (!camera.isEmpty()) {
      return;
    }
    const next = new WebGazerSensor();
    camera.claim(next);
    setSetup({ step: "starting" });
    const failure = await tryStart(next);
    if (!camera.holds(next)) {
      return;
    }
    if (failure === null) {
      setSensor(next);
      setSetup({ step: "ready" });
      return;
    }
    camera.drop();
    setSetup(failure);
  };

  /** Setup was closed: a camera not handed to the session is turned off, and setup starts afresh. */
  const reset = () => {
    camera.release();
    setSensor(null);
    setSetup({ step: "off" });
  };

  const finishCalibration = (result: CalibrationResult) => {
    if (sensor === null) {
      return;
    }
    camera.handOver();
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
