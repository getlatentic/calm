import type { Line } from "@/features/content-chat/transcript";

import type { Attached } from "./attachments";

/** The content the chat last showed, at the version it showed: what to open beside the chat. */
export function latestShown(lines: readonly Line[]): (Attached & { lineId: string }) | null {
  const view = lines.findLast((line) => line.from === "view" && line.tool === "show_content");
  if (!view || view.from !== "view") return null;
  const contentId = String(view.input.content_id ?? "");
  return contentId && view.version !== null ? { contentId, version: view.version, lineId: view.id } : null;
}
