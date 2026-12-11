/** How far one arrow-key press moves the edge, in pixels. */
export const STEP = 24;

export type DragStart = { width: number; x: number };

/** Which side of its column the edge is on: a panel on the right has its edge on the left. */
export type Edge = "left" | "right";

/** Moving the edge away from the column makes it wider. */
const OUTWARD: Record<Edge, number> = { left: -1, right: 1 };

export function widthAfterDrag(start: DragStart, clientX: number, edge: Edge): number {
  return start.width + OUTWARD[edge] * (clientX - start.x);
}

const ARROW_DIRECTION = new Map([
  ["ArrowLeft", -1],
  ["ArrowRight", 1],
]);

/** The width after an arrow key on the edge, or null for a key that does not resize. */
export function widthAfterKey(key: string, width: number, edge: Edge): null | number {
  const direction = ARROW_DIRECTION.get(key);
  if (direction === undefined) {
    return null;
  }
  return width + OUTWARD[edge] * direction * STEP;
}
