/** How far one arrow-key press moves the panel edge, in pixels. */
export const STEP = 24;

export type DragStart = { width: number; x: number };

/** The panel is on the right: dragging left makes it wider. */
export function widthAfterDrag(start: DragStart, clientX: number): number {
  return start.width + (start.x - clientX);
}

/** The width after an arrow key on the edge, or null for a key that does not resize. */
export function widthAfterKey(key: string, width: number): null | number {
  if (key === "ArrowLeft") {
    return width + STEP;
  }
  if (key === "ArrowRight") {
    return width - STEP;
  }
  return null;
}
