import type { Slide } from "./slideDeck";

/** Every slide is laid out on this canvas, 16:9, and scaled as a whole to the space it is shown in. */
export const CANVAS = { width: 1280, height: 720 } as const;

/** The scale that fits the whole canvas inside a ``width`` × ``height`` box. */
export function canvasScale(width: number, height: number): number {
  if (width <= 0) {
    return 0;
  }
  const byWidth = width / CANVAS.width;
  return height > 0 ? Math.min(byWidth, height / CANVAS.height) : byWidth;
}

/** Text shrinks in these steps when a slide's content does not fit, and never below the last. */
export const TEXT_FITS = [1, 0.9, 0.8, 0.72, 0.64, 0.56] as const;

/** The next smaller text size after ``fit``, or null when the text is already at the smallest. */
export function smallerFit(fit: number): null | number {
  return TEXT_FITS.find((step) => step < fit) ?? null;
}

export type SlideLayout = "cover" | "figure" | "points" | "points-and-figure";

/**
 * How a slide uses the canvas: the cover as a title slide; a drawing with one point under the
 * title, the drawing filling the rest; a drawing beside a list of points; or points alone.
 */
export function slideLayout(slide: Slide): SlideLayout {
  if (slide.cover) {
    return "cover";
  }
  if (!slide.figure) {
    return "points";
  }
  return slide.points.length > 1 ? "points-and-figure" : "figure";
}
