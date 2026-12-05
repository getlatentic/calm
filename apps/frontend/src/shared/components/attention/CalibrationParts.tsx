import type { ReactNode } from "react";

import { type CalibrationView, dotAppearance, dotLabel, type Point } from "./calibrationView";

export function CalibrationLayout({ children }: { children: ReactNode }) {
  return (
    <div
      aria-labelledby="calibration-title"
      aria-modal="true"
      className="bg-surface/95 fixed inset-0 z-[70]"
      data-testid="gaze-calibration"
      role="dialog"
    >
      {children}
    </div>
  );
}

export function CalibrationHeading({ title, text }: { text: string; title: string }) {
  return (
    <div className="mx-auto mt-[10%] max-w-md px-4 text-center">
      <h2 className="text-ink text-lg font-semibold" id="calibration-title">
        {title}
      </h2>
      <p className="text-ink-2 mt-1 text-sm">{text}</p>
    </div>
  );
}

export function CalibrationDot({ view, point, onClick }: { onClick: () => void; point: Point; view: CalibrationView }) {
  const { tabIndex, tone, count } = dotAppearance(view);
  return (
    <button
      aria-label={dotLabel(view)}
      className={`absolute grid size-9 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full text-xs font-semibold text-white ${tone}`}
      style={{ left: `${point.x}px`, top: `${point.y}px` }}
      tabIndex={tabIndex}
      type="button"
      onClick={onClick}
    >
      {count}
    </button>
  );
}
