import type { Line } from "./transcript";

/** A page the server draws in the chat: its heading, and its button once it is folded away. */
type ServerPage = { folded: string; heading: string };

/** The tools whose pages the server draws in the chat, not content it shows. */
const SERVER_PAGES: Readonly<Record<string, ServerPage>> = {
  choose_version: { heading: "Choose a version", folded: "Show the versions" },
};

export type ViewLine = Extract<Line, { from: "view" }>;

/** How a content view is drawn in the chat: a button that shows it, or the view itself. */
export type ViewMode =
  | { contentId: string; heading: string; kind: "content"; version: null | number }
  | { heading: string; kind: "picker" }
  | { kind: "collapsed"; label: string };

const whole = (value: unknown): null | number =>
  typeof value === "number" && Number.isInteger(value) && value >= 1 ? value : null;

export const contentIdOf = (input: Record<string, unknown>): string =>
  typeof input.content_id === "string" ? input.content_id : "";

/** A view the page opens beside the chat, so the chat holds a link to it: content, not a server page. */
export const isCardView = (line: ViewLine, canOpenBeside: boolean): boolean =>
  canOpenBeside && !Object.hasOwn(SERVER_PAGES, line.tool) && contentIdOf(line.input) !== "";

function collapsedLabel(page: ServerPage | undefined, name: string | undefined): string {
  if (page) {
    return page.folded;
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
}: {
  line: ViewLine;
  /** What the content is called, when the chat knows. */
  name: string | undefined;
  /** The latest view is open; an earlier one is a button until it is shown. */
  open: boolean;
  shown: boolean;
}): ViewMode {
  const page = Object.hasOwn(SERVER_PAGES, line.tool) ? SERVER_PAGES[line.tool] : undefined;
  const contentId = contentIdOf(line.input);
  if (!open && !shown) {
    return { kind: "collapsed", label: collapsedLabel(page, name) };
  }
  if (page) {
    return { kind: "picker", heading: page.heading };
  }
  return {
    kind: "content",
    heading: contentHeading(name, line.version),
    contentId,
    version: whole(line.input.version),
  };
}
