import { defaultUrlTransform } from "react-markdown";

/**
 * A link the engine's agent writes to content it saved: the MCP resource ``content://{id}`` for
 * the content, or ``content://{id}/file`` for the file made of it. Some harnesses prefix the
 * resources they cite with ``sandbox:``. A browser cannot open either, so the page decides.
 */
export type ContentLink = { contentId: string; file: boolean };

const CONTENT_LINK = /^(?:sandbox:)?content:\/\/([\w-]+)(\/file)?\/?$/;

export function contentLinkOf(href: string): ContentLink | null {
  const found = CONTENT_LINK.exec(href.trim());
  return found ? { contentId: found[1], file: found[2] === "/file" } : null;
}

/** Keeps a content link for the page to handle; any other URL is made safe as markdown makes it. */
export const keepContentLinks = (url: string): string => (contentLinkOf(url) === null ? defaultUrlTransform(url) : url);
