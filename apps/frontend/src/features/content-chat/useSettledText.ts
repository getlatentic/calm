import { useEffect, useRef, useState } from "react";

/**
 * The text, but a new one waits until the one on screen has been up for `holdMs`. Fast changes
 * collapse to the latest, so a status never flickers past before it can be read. The first
 * change shows at once, and while not `active` every change does, so the next run starts on
 * its own first text, not on what the last one ended with.
 */
export function useSettledText(text: string, holdMs: number, active: boolean): string {
  const [shown, setShown] = useState(text);
  const shownAt = useRef(0);

  useEffect(() => {
    if (text === shown) {
      return undefined;
    }
    const wait = active ? Math.max(0, shownAt.current + holdMs - Date.now()) : 0;
    const timer = setTimeout(() => {
      shownAt.current = active ? Date.now() : 0;
      setShown(text);
    }, wait);
    return () => clearTimeout(timer);
  }, [text, shown, holdMs, active]);

  return shown;
}
