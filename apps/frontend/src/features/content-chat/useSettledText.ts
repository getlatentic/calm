import { useEffect, useRef, useState } from "react";

export type Settling = {
  /** How long the text on screen stays up before another can replace it. */
  holdMs: number;
  /** How long a new text must stay the latest before it shows, so a brief one never does. */
  settleMs: number;
};

/**
 * The text, but a new one waits until the one on screen has been up for `holdMs` and has been
 * the latest for `settleMs`. Fast changes collapse to the latest, so a status never flickers
 * past before it can be read. The first change shows at once, and while not `active` every
 * change does, so the next run starts on its own first text, not on what the last one ended with.
 */
export function useSettledText(text: string, { holdMs, settleMs }: Settling, active: boolean): string {
  const [shown, setShown] = useState(text);
  const shownAt = useRef(0);

  useEffect(() => {
    if (text === shown) {
      return undefined;
    }
    const settled = shownAt.current > 0;
    const wait = active && settled ? Math.max(settleMs, shownAt.current + holdMs - Date.now()) : 0;
    const timer = setTimeout(() => {
      shownAt.current = active ? Date.now() : 0;
      setShown(text);
    }, wait);
    return () => clearTimeout(timer);
  }, [text, shown, holdMs, settleMs, active]);

  return shown;
}
