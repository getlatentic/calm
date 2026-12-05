import { useEffect, useRef } from "react";

/** A marker to put at the foot of a list; the list scrolls to it whenever it grows. */
export function useScrollToEnd(lineCount: number, growingChars: number, queuedCount: number) {
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    end.current?.scrollIntoView?.({ block: "end" });
  }, [lineCount, growingChars, queuedCount]);
  return end;
}
