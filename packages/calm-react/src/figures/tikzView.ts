/** What a TikZ figure shows: the drawing, a placeholder while it loads, or its caption in its place. */
export type TikzView =
  { alt: string; kind: "drawing"; src: string } | { kind: "fallback"; text: string } | { kind: "loading" };

export function tikzView({
  failed,
  tikz,
  drawnId,
  caption,
}: {
  caption?: null | string;
  /** The id of the drawing of the current source, once it is known. */
  drawnId: null | string;
  failed: boolean;
  /** The host's URL for a drawing, when it serves drawings. */
  tikz: ((id: string) => string) | undefined;
}): TikzView {
  if (failed || !tikz) {
    return {
      kind: "fallback",
      text: caption ? `Figure: ${caption}` : "A figure the teacher drew is not available here.",
    };
  }
  if (drawnId) {
    return { kind: "drawing", src: tikz(drawnId), alt: caption ?? "A figure the teacher drew" };
  }
  return { kind: "loading" };
}
