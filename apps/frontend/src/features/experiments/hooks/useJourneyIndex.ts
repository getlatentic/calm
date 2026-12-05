import { useEffect, useRef, useState } from "react";

import { clampIndex } from "../lib/clampIndex";

const IGNORES_ARROW_KEYS = "input, select, textarea, [role='combobox'], [role='listbox']";

/**
 * The step a journey deck shows, kept by the parent when it passes `index` (in the URL,
 * say) and by the deck otherwise; the ← → keys move it, unless a form control has focus.
 */
export function useJourneyIndex({
  count,
  index,
  onIndexChange,
}: {
  count: number;
  index?: number;
  onIndexChange?: (index: number) => void;
}) {
  const [own, setOwn] = useState(0);
  const current = clampIndex(index ?? own, count);

  const go = (to: number) => {
    const next = clampIndex(to, count);
    setOwn(next);
    onIndexChange?.(next);
  };

  // Presses land faster than renders, so each moves from the step the last press reached.
  const reached = useRef(current);
  useEffect(() => {
    reached.current = current;
  }, [current]);
  useEffect(() => {
    const move = (by: number) => {
      const next = clampIndex(reached.current + by, count);
      reached.current = next;
      setOwn(next);
      onIndexChange?.(next);
    };
    const onKey = (event: KeyboardEvent) => {
      if ((event.target as HTMLElement | null)?.closest(IGNORES_ARROW_KEYS)) {
        return;
      }
      if (event.key === "ArrowRight") {
        move(1);
      }
      if (event.key === "ArrowLeft") {
        move(-1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [count, onIndexChange]);

  return { current, go };
}
