/** Space between the selected text and the bubble below it, in pixels. */
const GAP_BELOW_SELECTION = 8;

/** Where the bubble sits: just under the start of the selected text. */
export const bubblePositionOf = (rect: { bottom: number; left: number; }) =>
  ({ position: "fixed", left: rect.left, top: rect.bottom + GAP_BELOW_SELECTION }) as const;

/** What the teacher asked, without surrounding blanks; none while nothing is written. */
export function askedRequestOf(request: string): null | string {
  const asked = request.trim();
  return asked === "" ? null : asked;
}
