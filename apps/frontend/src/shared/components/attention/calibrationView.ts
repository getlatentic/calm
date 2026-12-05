import { assertNever } from "@/shared/lib/assertNever";

export const CLICKS_PER_POINT = 4;

export type Point = {
  x: number;
  y: number;
}

/** What the calibration screen is asking for: clicks on a dot, or a steady look at one. */
export type CalibrationView =
  | { clicksLeft: number; dot: number; dots: number; kind: "training"; point: Point | undefined; }
  | { dot: number; dots: number; kind: "verifying"; point: Point | undefined; };

export function calibrationCopy(view: CalibrationView): { text: string; title: string; } {
  switch (view.kind) {
    case "training":
      return {
        title: "Look at each dot and click it",
        text: `Click each dot ${CLICKS_PER_POINT} times while you look at it. Dot ${view.dot} of ${view.dots}.`,
      };
    case "verifying":
      return {
        title: "Now just look at each dot",
        text: `Keep your head still and look at the dot (${view.dot} of ${view.dots}). Nothing to click.`,
      };
    default:
      return assertNever(view);
  }
}

export function dotLabel(view: CalibrationView): string {
  return view.kind === "verifying" ? "Look at this dot" : `Dot ${view.dot}, click ${view.clicksLeft} more times`;
}

/** How a calibration dot looks and behaves: dim and out of the tab order while only being looked at. */
export function dotAppearance(view: CalibrationView) {
  const verifying = view.kind === "verifying";
  return {
    tabIndex: verifying ? -1 : 0,
    tone: verifying ? "bg-accent/50" : "bg-accent",
    count: view.kind === "training" ? view.clicksLeft : "",
  };
}
