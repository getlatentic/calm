import type { CalibrationResult } from "@/shared/hooks/attention/useCameraSetup";
import type { WebGazerSensor } from "@/shared/lib/gaze/webgazerSensor";

import { Button } from "@/shared/components/ui/button";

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
  onCancel: () => void;
  onDone: (result: CalibrationResult) => void;
  sensor: WebGazerSensor;
}) {
  const { view, clickDot } = useGazeCalibration(sensor, onDone);
  const { title, text } = calibrationCopy(view);
  const { point } = view;
  return (
    <CalibrationLayout>
      <CalibrationHeading text={text} title={title} />
      {point && <CalibrationDot point={point} view={view} onClick={clickDot} />}
      <Button className="absolute right-4 bottom-4" size="sm" variant="outline" onClick={onCancel}>
        Cancel calibration
      </Button>
    </CalibrationLayout>
  );
}
