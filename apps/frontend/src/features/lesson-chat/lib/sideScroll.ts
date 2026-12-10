/** How far a box that scrolls sideways is scrolled, and how wide its content is. */
export type SideScroll = { clientWidth: number; scrollLeft: number; scrollWidth: number };

/** Whether there is more to see on each side; a pixel of rounding is not more. */
export function scrollRoom({ clientWidth, scrollLeft, scrollWidth }: SideScroll): { back: boolean; forward: boolean } {
  return {
    back: scrollLeft > 1,
    forward: scrollLeft + clientWidth < scrollWidth - 1,
  };
}

/** One press moves most of a screen, keeping a column in view for her place. */
export const scrollStep = (clientWidth: number): number => Math.round(clientWidth * 0.8);
