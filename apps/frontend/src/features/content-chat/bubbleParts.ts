import type { Line } from "./transcript";

type BubbleLine = Extract<Line, { from: "error" | "teacher" }>;

export type BubbleParts = {
  /** The chips for the attached materials; null when the message attached none. */
  chips: null | { key: string; label: string }[];
  /** The text the teacher pointed at; absent when nothing was pointed at. */
  pointed: string | undefined;
};

/** What a chat bubble shows besides its text: its attached materials and the passage pointed at. */
export function bubbleParts(line: BubbleLine, nameOf?: (contentId: string) => string | undefined): BubbleParts {
  if (line.from !== "teacher") {
    return { chips: null, pointed: undefined };
  }
  const chips =
    line.attached?.map((item) => {
      const name = nameOf?.(item.contentId);
      const prefix = name ? `${name} ` : "";
      return { key: `${item.contentId}-${item.version}`, label: `${prefix}v${item.version}` };
    }) ?? null;
  return { chips, pointed: line.pointed };
}
