import type { ChatHighlight } from "@/features/content-chat/chatApi";

/** Sent on the window when a view of some content sends the teacher's comment to the chat. */
export const COMMENT_EVENT = "content-chat:comment";

export type ViewComment = {
  /** The version of the content the comment is about, when the view chose one. */
  baseVersion?: null | number;
  /** The content the view shows; none for a page about no one item, such as the plan step. */
  contentId: null | string;
  highlight: ChatHighlight | null;
  /** Set by the chat of this content that takes the comment. */
  taken?: boolean;
  text: string;
};

/** Where in the content the page itself knows the teacher pointed. */
const POINTS = ["unit_id", "path"] as const;

const record = (value: unknown): Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : {};

const text = (value: unknown): string => (typeof value === "string" ? value.trim() : "");

function highlightOf(meta: unknown): ChatHighlight | null {
  const given = record(record(meta).highlight);
  const selected = text(given.selected_text);
  if (!selected) {
    return null;
  }
  const pointed = POINTS.map((key) => [key, text(given[key])] as const).filter(([, value]) => value);
  return { selected_text: selected, ...Object.fromEntries(pointed) };
}

/** The version a view chose, which it puts in the `_meta` of its text block; a whole number. */
function baseVersionOf(meta: unknown): null | number {
  const given = record(meta).base_version;
  return typeof given === "number" && Number.isInteger(given) && given >= 1 ? given : null;
}

/**
 * The comment a view sent as a message (`ui/message`): its text, and where in the content the
 * teacher pointed or the version it chose, which the view puts in the `_meta` of its text block.
 * None when the view sent no text.
 */
export function commentFromMessage(params: unknown, contentId: unknown): null | ViewComment {
  const { content } = record(params);
  const blocks = (Array.isArray(content) ? content : []).map(record);
  const said = blocks
    .map((block) => text(block.text))
    .filter(Boolean)
    .join("\n\n");
  if (!said) {
    return null;
  }
  const id = text(contentId) || null;
  const pointed = blocks.map(({ _meta: meta }) => highlightOf(meta)).find(Boolean);
  const chosen = blocks.map(({ _meta: meta }) => baseVersionOf(meta)).find(Boolean);
  return { contentId: id, text: said, highlight: pointed ?? null, baseVersion: chosen ?? null };
}

/** Hand a view's comment to the chat of its content; whether a chat took it. */
export function deliverComment(comment: ViewComment): boolean {
  const offered: ViewComment = { ...comment, taken: false };
  window.dispatchEvent(new CustomEvent(COMMENT_EVENT, { detail: offered }));
  return offered.taken === true;
}
