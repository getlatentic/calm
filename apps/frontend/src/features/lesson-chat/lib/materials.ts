import type { ContentSummary } from "@/features/content/types";

import type { Material } from "./attachments";

/**
 * The class's materials of a lesson, for the chat to attach and show: the learners' own copies
 * are left out, and so is any material its lesson has closed.
 */
export function materialsOf(
  made: readonly ContentSummary[],
  labelOf: (type: string) => string,
): Material[] {
  return made
    .filter((content) => content.student_id === null && !content.read_only)
    .map((content) => ({
      contentId: content.id,
      type: content.type,
      label: labelOf(content.type),
      approvedVersion:
        content.approved_version ?? (content.review_status === "approved" ? content.version : null),
      newestVersion: content.version,
      status: content.review_status,
    }));
}

/** The label of a content type, or the type itself while the types are unknown. */
export const typeLabeller =
  (types: readonly { label: string; type: string; }[] | undefined) =>
  (type: string): string =>
    types?.find((info) => info.type === type)?.label ?? type;
