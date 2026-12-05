import type { ContentItem } from "./types";

/** What a material shown beside a chat is: loading, not readable, or ready to draw. */
export type ContentAtView = { item: ContentItem; kind: "ready" } | { kind: "loading" } | { kind: "unreadable" };

export function contentAtView(item: ContentItem | null, isLoading: boolean): ContentAtView {
  if (isLoading) {
    return { kind: "loading" };
  }
  if (!item) {
    return { kind: "unreadable" };
  }
  return { kind: "ready", item };
}
