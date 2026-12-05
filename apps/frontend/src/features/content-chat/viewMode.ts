import type { Line } from "./transcript";

/** The tool whose page lets the teacher pick the version to change. */
const CHOOSE_VERSION = "choose_version";

type ViewLine = Extract<Line, { from: "view" }>;

/** How a content view is drawn in the chat: a card that opens it, a button that shows it, or the view itself. */
export type ViewMode =
  | { contentId: string; heading: string; kind: "content"; version: null | number }
  | { contentId: string; kind: "card"; name: string; version: null | number }
  | { heading: string; kind: "picker" }
  | { kind: "collapsed"; label: string };

const whole = (value: unknown): null | number =>
  typeof value === "number" && Number.isInteger(value) && value >= 1 ? value : null;

export const contentIdOf = (input: Record<string, unknown>): string =>
  typeof input.content_id === "string" ? input.content_id : "";

function collapsedLabel(choosing: boolean, name: string | undefined): string {
  if (choosing) {
    return "Show the versions";
  }
  return name ? `Show ${name}` : "Show the content";
}

function contentHeading(name: string | undefined, version: null | number): string {
  const heading = name ? `${name} now` : "The content now";
  return version === null ? heading : `${heading} · version ${version}`;
}

export function viewMode({
  line,
  open,
  shown,
  name,
  canOpenBeside,
}: {
  /** The page shows content beside the chat, so the chat holds a card. */
  canOpenBeside: boolean;
  line: ViewLine;
  /** What the content is called, when the chat knows. */
  name: string | undefined;
  /** The latest view is open; an earlier one is a button until it is shown. */
  open: boolean;
  shown: boolean;
}): ViewMode {
  const choosing = line.tool === CHOOSE_VERSION;
  const contentId = contentIdOf(line.input);
  if (canOpenBeside && !choosing && contentId) {
    return { kind: "card", contentId, version: line.version, name: name ?? "Material" };
  }
  if (!open && !shown) {
    return { kind: "collapsed", label: collapsedLabel(choosing, name) };
  }
  if (choosing) {
    return { kind: "picker", heading: "Choose a version" };
  }
  return {
    kind: "content",
    heading: contentHeading(name, line.version),
    contentId,
    version: whole(line.input.version),
  };
}
