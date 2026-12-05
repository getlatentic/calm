import type { ReactNode } from "react";

import { dotAppearance, dotLabel, type CalibrationView, type Point } from "./calibrationView";

export function CalibrationLayout({ children }: { children: ReactNode }) {
  return (
    <div role="dialog" aria-modal="true" aria-labelledby="calibration-title" className="fixed inset-0 z-[70] bg-surface/95" data-testid="gaze-calibration">
      {children}
    </div>
  );
}

export function CalibrationHeading({ title, text }: { title: string; text: string }) {
  return (
    <div className="mx-auto mt-[10%] max-w-md px-4 text-center">
      <h2 id="calibration-title" className="text-lg font-semibold text-ink">
        {title}
      </h2>
      <p className="mt-1 text-sm text-ink-2">{text}</p>
    </div>
  );
}

export function CalibrationDot({ view, point, onClick }: { view: CalibrationView; point: Point; onClick: () => void }) {
  const { tabIndex, tone, count } = dotAppearance(view);
  return (
    <button
      type="button"
      onClick={onClick}
      tabIndex={tabIndex}
      aria-label={dotLabel(view)}
      style={{ left: `${point.x}px`, top: `${point.y}px` }}
      className={`absolute grid size-9 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full text-xs font-semibold text-white ${tone}`}
    >
      {count}
    </button>
  );
}
