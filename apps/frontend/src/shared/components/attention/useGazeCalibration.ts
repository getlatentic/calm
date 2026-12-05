import {
  calibrationPoints,
  DEFAULT_TRIGGER,
  meanErrorPx,
  qualityFor,
  verificationPoints,
  type VerificationRun,
} from "@calm/attention";
import { useEffect, useState } from "react";

import type { CalibrationResult } from "@/shared/hooks/attention/useCameraSetup";
import type { WebGazerSensor } from "@/shared/lib/gaze/webgazerSensor";

import { type CalibrationView, CLICKS_PER_POINT } from "./calibrationView";

const SETTLE_MS = 700;
const COLLECT_MS = 1_600;

const pause = (ms: number) =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });

type VerificationTargets = ReturnType<typeof verificationPoints>;

type Verification = {
  isLive: () => boolean;
  onTarget: (index: number) => void;
  sensor: WebGazerSensor;
  targets: VerificationTargets;
};

/** Looks at each target in turn; null when the screen was closed before the last one. */
async function verify(run: Verification, index = 0, done: VerificationRun[] = []): Promise<null | VerificationRun[]> {
  if (index >= run.targets.length) {
    return done;
  }
  const target = run.targets[index];
  run.onTarget(index);
  await pause(SETTLE_MS);
  const samples = await run.sensor.collect(COLLECT_MS);
  if (!run.isLive()) {
    return null;
  }
  return verify(run, index + 1, [...done, { target, samples }]);
}

function calibrationResult(runs: VerificationRun[]): CalibrationResult {
  const error = meanErrorPx(runs);
  return {
    quality: qualityFor(error, DEFAULT_TRIGGER.maxCalibrationErrorPx),
    meanErrorPx: error === null ? null : Math.round(error),
  };
}

/**
 * Trains the gaze estimator on the clicked points, then checks it against points the learner only
 * looks at, and reports the result. Returns what the screen should ask for and what a click on the dot does.
 */
export function useGazeCalibration(sensor: WebGazerSensor, onDone: (result: CalibrationResult) => void) {
  const [training] = useState(() => calibrationPoints(window.innerWidth, window.innerHeight));
  const [checking] = useState(() => verificationPoints(window.innerWidth, window.innerHeight));
  const [index, setIndex] = useState(0);
  const [clicks, setClicks] = useState(0);
  const [verifying, setVerifying] = useState(false);
  const [checkIndex, setCheckIndex] = useState(0);

  useEffect(() => {
    if (!verifying) {
      return undefined;
    }
    let live = true;
    const report = (runs: null | VerificationRun[]) => {
      if (runs) {
        onDone(calibrationResult(runs));
      }
    };
    void verify({ sensor, targets: checking, onTarget: setCheckIndex, isLive: () => live }).then(report);
    return () => {
      live = false;
    };
  }, [verifying, checking, sensor, onDone]);

  const view: CalibrationView = verifying
    ? { kind: "verifying", point: checking[checkIndex], dot: checkIndex + 1, dots: checking.length }
    : {
        kind: "training",
        point: training[index],
        dot: index + 1,
        dots: training.length,
        clicksLeft: CLICKS_PER_POINT - clicks,
      };

  const clickDot = () => {
    const { point } = view;
    if (view.kind === "verifying" || point === undefined) {
      return;
    }
    sensor.train(point.x, point.y);
    if (clicks + 1 < CLICKS_PER_POINT) {
      setClicks(clicks + 1);
      return;
    }
    setClicks(0);
    if (index + 1 < training.length) {
      setIndex(index + 1);
    } else {
      setVerifying(true);
    }
  };

  return { view, clickDot };
}
