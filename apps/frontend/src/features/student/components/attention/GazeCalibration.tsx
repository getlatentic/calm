import { useEffect, useState } from "react";
import { calibrationPoints, DEFAULT_TRIGGER, meanErrorPx, qualityFor, verificationPoints, type VerificationRun } from "@calm/attention";

import { Button } from "@/shared/components/ui/button";
import type { CalibrationResult } from "@/features/student/hooks/useCameraSetup";
import type { WebGazerSensor } from "@/shared/lib/gaze/webgazerSensor";

const CLICKS_PER_POINT = 4;
const SETTLE_MS = 700;
const COLLECT_MS = 1_600;

const pause = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * Trains the gaze estimator on nine clicked points, then checks it against five points the learner
 * only looks at. The check gives the error in pixels that decides whether gaze check-ins may run.
 */
export function GazeCalibration({
  sensor,
  onDone,
  onCancel,
}: {
  sensor: WebGazerSensor;
  onDone: (result: CalibrationResult) => void;
  onCancel: () => void;
}) {
  const [training] = useState(() => calibrationPoints(window.innerWidth, window.innerHeight));
  const [checking] = useState(() => verificationPoints(window.innerWidth, window.innerHeight));
  const [index, setIndex] = useState(0);
  const [clicks, setClicks] = useState(0);
  const [verifying, setVerifying] = useState(false);
  const [checkIndex, setCheckIndex] = useState(0);

  useEffect(() => {
    if (!verifying) return;
    let live = true;
    void (async () => {
      const runs: VerificationRun[] = [];
      for (const [i, target] of checking.entries()) {
        setCheckIndex(i);
        await pause(SETTLE_MS);
        const samples = await sensor.collect(COLLECT_MS);
        if (!live) return;
        runs.push({ target, samples });
      }
      const error = meanErrorPx(runs);
      onDone({ quality: qualityFor(error, DEFAULT_TRIGGER.maxCalibrationErrorPx), meanErrorPx: error === null ? null : Math.round(error) });
    })();
    return () => {
      live = false;
    };
  }, [verifying, checking, sensor, onDone]);

  const point = verifying ? checking[checkIndex] : training[index];
  const remaining = CLICKS_PER_POINT - clicks;

  const onTarget = () => {
    if (verifying || point === undefined) return;
    sensor.train(point.x, point.y);
    if (clicks + 1 < CLICKS_PER_POINT) return setClicks(clicks + 1);
    setClicks(0);
    if (index + 1 < training.length) setIndex(index + 1);
    else setVerifying(true);
  };

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="calibration-title" className="fixed inset-0 z-[70] bg-surface/95" data-testid="gaze-calibration">
      <div className="mx-auto mt-[10%] max-w-md px-4 text-center">
        <h2 id="calibration-title" className="text-lg font-semibold text-ink">
          {verifying ? "Now just look at each dot" : "Look at each dot and click it"}
        </h2>
        <p className="mt-1 text-sm text-ink-2">
          {verifying
            ? `Keep your head still and look at the dot (${checkIndex + 1} of ${checking.length}). Nothing to click.`
            : `Click each dot ${CLICKS_PER_POINT} times while you look at it. Dot ${index + 1} of ${training.length}.`}
        </p>
      </div>
      {point !== undefined ? (
        <button
          type="button"
          onClick={onTarget}
          tabIndex={verifying ? -1 : 0}
          aria-label={verifying ? "Look at this dot" : `Dot ${index + 1}, click ${remaining} more times`}
          style={{ left: `${point.x}px`, top: `${point.y}px` }}
          className={`absolute grid size-9 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full text-xs font-semibold text-white ${verifying ? "bg-accent/50" : "bg-accent"}`}
        >
          {verifying ? "" : remaining}
        </button>
      ) : null}
      <Button variant="outline" size="sm" className="absolute right-4 bottom-4" onClick={onCancel}>
        Cancel calibration
      </Button>
    </div>
  );
}
