import { useCallback, useState } from "react";

/** A column the teacher can resize: how wide it starts, how narrow and wide it may be, and where its width is kept. */
export type WidthBounds = { initial: number; key: string; max: number; min: number };

/** The agent panel on the right of a page. */
export const RIGHT_PANEL: WidthBounds = { key: "right-panel-width", initial: 360, min: 300, max: 720 };

export const clampWidth = (bounds: WidthBounds, width: number): number =>
  Math.min(bounds.max, Math.max(bounds.min, Math.round(width)));

function stored(bounds: WidthBounds): number {
  try {
    const value = Number(window.localStorage.getItem(bounds.key));
    return Number.isFinite(value) && value > 0 ? clampWidth(bounds, value) : bounds.initial;
  } catch {
    return bounds.initial;
  }
}

/** A column's width, which the teacher can change and which is remembered in this browser. */
export function useStoredWidth(bounds: WidthBounds): [number, (width: number) => void] {
  const [width, setWidth] = useState(() => stored(bounds));
  const change = useCallback(
    (next: number) => {
      const clamped = clampWidth(bounds, next);
      setWidth(clamped);
      try {
        window.localStorage.setItem(bounds.key, String(clamped));
      } catch {
        /* The width still changes; it is just not remembered */
      }
    },
    [bounds],
  );
  return [width, change];
}
