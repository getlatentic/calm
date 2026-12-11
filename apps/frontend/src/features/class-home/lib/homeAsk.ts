/** The address parameter that opens Home with words already in its box, unsent. */
export const HOME_DRAFT = "draft";

/** The page at ``path`` with ``text`` in Home's box, unsent; the bare page when nothing was typed. */
export const draftingAt = (path: string, text: string): string =>
  text.trim() ? `${path}?${HOME_DRAFT}=${encodeURIComponent(text)}` : path;
