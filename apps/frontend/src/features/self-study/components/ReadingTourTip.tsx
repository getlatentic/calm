import type { RefObject } from "react";

import type { TourStep } from "@/features/self-study/services/tourStep";

import { type TipContent, TourTip } from "./TourTip";

const TIPS: Record<TourStep, TipContent> = {
  panel: {
    title: "Eye tracking is on",
    body: "This panel will show you which part of the lesson you are seemingly looking at. While you are studying, do as you usually do.",
    count: "1 of 2",
    place: "below",
  },
  checkin: {
    title: "Check-in",
    body: "When you have been gazing elsewhere for some time, you will receive a quick question, which you can answer as you like.",
    count: "2 of 2",
    place: "above",
  },
};

/** The tip for the current guided-tour step: the gaze panel first, then the check-in launcher. */
export function ReadingTourTip({
  tip,
  panel,
  launcher,
  onDone,
}: {
  launcher: RefObject<HTMLElement | null>;
  onDone: (step: TourStep) => void;
  panel: RefObject<HTMLElement | null>;
  tip: null | TourStep;
}) {
  if (tip === null) {
    return null;
  }
  const targets: Record<TourStep, RefObject<HTMLElement | null>> = { panel, checkin: launcher };
  return <TourTip content={TIPS[tip]} target={targets[tip]} onDone={() => onDone(tip)} />;
}
