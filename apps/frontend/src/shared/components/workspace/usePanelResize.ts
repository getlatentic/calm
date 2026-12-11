import { type KeyboardEvent, type PointerEvent, useRef } from "react";

import { type DragStart, type Edge, widthAfterDrag, widthAfterKey } from "./resizeStep";

/** Drag and keyboard handlers for the edge of a resizable column. */
export function usePanelResize(width: number, onChange: (width: number) => void, edge: Edge) {
  const drag = useRef<DragStart | null>(null);

  const onPointerDown = (event: PointerEvent<HTMLElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { x: event.clientX, width };
  };

  const onPointerMove = (event: PointerEvent<HTMLElement>) => {
    if (drag.current) {
      onChange(widthAfterDrag(drag.current, event.clientX, edge));
    }
  };

  const onPointerUp = () => {
    drag.current = null;
  };

  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    const next = widthAfterKey(event.key, width, edge);
    if (next === null) {
      return;
    }
    onChange(next);
    event.preventDefault();
  };

  return { onPointerDown, onPointerMove, onPointerUp, onKeyDown };
}
