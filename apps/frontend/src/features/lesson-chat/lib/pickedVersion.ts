import type { ViewComment } from "@/features/mcp-app/viewMessage";

import type { Attached, Material } from "./attachments";

const versionShown = (material: Material, shown: Attached | null): number =>
  shown?.contentId === material.contentId ? shown.version : material.newestVersion;

/** What a page the chat shows sends the chat as a message: its text and what it is about. */
export type PagedMessage = { attached: Attached[]; text: string };

/**
 * A comment from a page of the chat, as the message to send: about the material it shows, at the
 * version the page chose, else the one open beside the chat, else the newest. Text selected in the page is quoted first. A page
 * about no one material, such as the plan step, sends its text alone. None when the page shows
 * content that is not a material of this lesson.
 */
export function commentAsMessage(
  comment: ViewComment,
  materials: readonly Material[],
  shown: Attached | null = null,
): null | PagedMessage {
  if (comment.contentId === null) {
    return { text: comment.text, attached: [] };
  }
  const material = materials.find((m) => m.contentId === comment.contentId);
  if (!material) {
    return null;
  }
  const quoted = comment.highlight?.selected_text;
  return {
    text: quoted ? `About "${quoted}": ${comment.text}` : comment.text,
    attached: [{ contentId: material.contentId, version: comment.baseVersion ?? versionShown(material, shown) }],
  };
}

/** Tells the page that sent the comment that a chat took it. */
export function markTaken(comment: ViewComment): void {
  Object.assign(comment, { taken: true });
}
