import { useEffect, useRef } from "react";

/** A marker to put at the foot of a list; the list scrolls to it whenever it grows. */
export function useScrollToEnd(lineCount: number, growingChars: number, queuedCount: number) {
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // The jsdom test environment has no scrollIntoView.
    const node: null | Partial<HTMLDivElement> = end.current;
    node?.scrollIntoView?.({ block: "end" });
  }, [lineCount, growingChars, queuedCount]);
  return end;
}
