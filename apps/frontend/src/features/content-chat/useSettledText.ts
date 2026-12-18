import { useEffect, useRef, useState } from "react";

/**
 * The text, but a new one waits until the one on screen has been up for `holdMs`. Fast changes
 * collapse to the latest, so a status never flickers past before it can be read. The first
 * change shows at once: nothing before it needs reading.
 */
export function useSettledText(text: string, holdMs: number): string {
  const [shown, setShown] = useState(text);
  const shownAt = useRef(0);

  useEffect(() => {
    if (text === shown) {
      return undefined;
    }
    const wait = Math.max(0, shownAt.current + holdMs - Date.now());
    const timer = setTimeout(() => {
      shownAt.current = Date.now();
      setShown(text);
    }, wait);
    return () => clearTimeout(timer);
  }, [text, shown, holdMs]);

  return shown;
}
