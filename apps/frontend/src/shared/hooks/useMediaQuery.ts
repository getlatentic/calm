import { useSyncExternalStore } from "react";

/** Whether the screen matches ``query``, kept current as the window resizes; false where media queries are unknown. */
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      if (typeof window === "undefined" || !window.matchMedia) return () => undefined;
      const list = window.matchMedia(query);
      list.addEventListener("change", onChange);
      return () => list.removeEventListener("change", onChange);
    },
    () => (typeof window !== "undefined" && window.matchMedia ? window.matchMedia(query).matches : false),
    () => false,
  );
}

/** Tailwind's ``md`` and ``lg`` breakpoints. */
export const MD_UP = "(min-width: 768px)";
export const LG_UP = "(min-width: 1024px)";
