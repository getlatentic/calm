import { Button } from "@/shared/components/ui/button";
import type { CalibrationResult } from "@/shared/hooks/attention/useCameraSetup";
import type { WebGazerSensor } from "@/shared/lib/gaze/webgazerSensor";

import { CalibrationDot, CalibrationHeading, CalibrationLayout } from "./CalibrationParts";
import { calibrationCopy } from "./calibrationView";
import { useGazeCalibration } from "./useGazeCalibration";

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
  const { view, clickDot } = useGazeCalibration(sensor, onDone);
  const { title, text } = calibrationCopy(view);
  const { point } = view;
  return (
    <CalibrationLayout>
      <CalibrationHeading title={title} text={text} />
      {point && <CalibrationDot view={view} point={point} onClick={clickDot} />}
      <Button variant="outline" size="sm" className="absolute right-4 bottom-4" onClick={onCancel}>
        Cancel calibration
      </Button>
    </CalibrationLayout>
  );
}
