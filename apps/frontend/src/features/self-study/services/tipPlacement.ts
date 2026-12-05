/** The target's rectangle on screen, with room around it for the spotlight. */
export type TargetBox = { height: number; left: number; top: number; width: number };

export const SPOTLIGHT_GAP = 8;
const TIP_WIDTH = 320;
const EDGE = 12;

/** The tip's left edge lines up with the target's right edge, kept inside the window. */
export function tipPlacement(box: TargetBox, place: "above" | "below", window: { height: number; width: number }) {
  const left = Math.max(EDGE, Math.min(box.left + box.width - TIP_WIDTH, window.width - TIP_WIDTH - EDGE));
  const vertical =
    place === "below" ? { top: box.top + box.height + EDGE } : { bottom: window.height - box.top + EDGE };
  return { left, ...vertical };
}
