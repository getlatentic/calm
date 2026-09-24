import { ContentSummary, ContentTypeSlug } from "./types";

export type ContentStatus = {
  label: string;
  variant: "default" | "accent" | "success" | "warning";
};

export const NOT_CREATED: ContentStatus = { label: "Not created", variant: "default" };

/**
 * A spec's audience as a teacher reads it. The stored spec names the reader by a
 * placeholder the server fills from the lesson's grade when it generates.
 */
export function audienceLine(audience: string): string {
  return audience.replaceAll("{reader}", "a learner");
}

/** The class-level content of a type for this lesson: the newest one, if any. */
export function currentContent(
  items: ContentSummary[],
  type: ContentTypeSlug
): ContentSummary | undefined {
  return items.find((item) => item.type === type && item.level === "class");
}

/**
 * Where one type stands for a lesson. Approving a class test is sending it to students,
 * so its approved state reads as sent.
 */
export function contentStatus(item: ContentSummary | undefined): ContentStatus {
  if (!item) return NOT_CREATED;
  if (item.review_status !== "approved") {
    return { label: "Awaiting your review", variant: "warning" };
  }
  return item.type === "class-test"
    ? { label: "Sent to students", variant: "success" }
    : { label: "Approved", variant: "success" };
}
