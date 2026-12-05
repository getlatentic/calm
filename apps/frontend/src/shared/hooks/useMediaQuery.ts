import { useSyncExternalStore } from "react";

const mediaList = (query: string): MediaQueryList | null => {
  if (typeof window === "undefined") {
    return null;
  }
  const matchMedia: unknown = Reflect.get(window, "matchMedia");
  return typeof matchMedia === "function" ? window.matchMedia(query) : null;
};

/** Whether the screen matches ``query``, kept current as the window resizes; false where media queries are unknown. */
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const list = mediaList(query);
      if (list === null) {
        return () => undefined;
      }
      list.addEventListener("change", onChange);
      return () => list.removeEventListener("change", onChange);
    },
    () => mediaList(query)?.matches ?? false,
    () => false,
  );
}

/** Tailwind's ``lg`` breakpoint. */
export const LG_UP = "(min-width: 1024px)";
