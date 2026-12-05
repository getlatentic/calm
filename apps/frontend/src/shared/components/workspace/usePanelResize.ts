import { type KeyboardEvent, type PointerEvent, useRef } from "react";

import { type DragStart, widthAfterDrag, widthAfterKey } from "./resizeStep";

/** Drag and keyboard handlers for the edge of the right panel. */
export function usePanelResize(width: number, onChange: (width: number) => void) {
  const drag = useRef<DragStart | null>(null);

  const onPointerDown = (event: PointerEvent<HTMLElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { x: event.clientX, width };
  };

  const onPointerMove = (event: PointerEvent<HTMLElement>) => {
    if (drag.current) {
      onChange(widthAfterDrag(drag.current, event.clientX));
    }
  };

  const onPointerUp = () => {
    drag.current = null;
  };

  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    const next = widthAfterKey(event.key, width);
    if (next === null) {
      return;
    }
    onChange(next);
    event.preventDefault();
  };

  return { onPointerDown, onPointerMove, onPointerUp, onKeyDown };
}
