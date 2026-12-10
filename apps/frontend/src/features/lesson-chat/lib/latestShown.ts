import type { Transcript } from "@/features/content-chat/transcript";

import type { Attached } from "./attachments";

/**
 * The content the chat last showed while the page watched, at the version it showed: what to open
 * beside the chat. What it showed in its past stays shut, so an old chat opens on the board.
 */
export function latestShown({
  lines,
  pastLines,
}: Pick<Transcript, "lines" | "pastLines">): (Attached & { lineId: string }) | null {
  if (pastLines === null) {
    return null;
  }
  const view = lines.slice(pastLines).findLast((line) => line.from === "view" && line.tool === "show_content");
  if (view?.from !== "view") {
    return null;
  }
  const id = view.input.content_id;
  const contentId = typeof id === "string" ? id : "";
  return contentId && view.version !== null ? { contentId, version: view.version, lineId: view.id } : null;
}
