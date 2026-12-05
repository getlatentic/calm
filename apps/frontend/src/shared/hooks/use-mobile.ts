import { useMediaQuery } from "./useMediaQuery";

const MOBILE_BREAKPOINT = 768;

/** Shadcn's sidebar asks this: below 768px it opens as a sheet. */
export function useIsMobile() {
  return !useMediaQuery(`(min-width: ${MOBILE_BREAKPOINT}px)`);
}
