import { apiFetch } from "@/shared/api/client";

import {
  Approval,
  Level,
  ContentItem,
  ContentSummary,
  ContentTypeInfo,
  ContentTypeSlug,
  Revision,
} from "../types";

const CONTENT = "/content";
const id = (contentId: string) => `${CONTENT}/${encodeURIComponent(contentId)}`;

/** Every content type with its current spec. */
export const listContentTypes = (): Promise<ContentTypeInfo[]> =>
  apiFetch<ContentTypeInfo[]>(`${CONTENT}/types`);

/** The content made from one plan version, newest first. */
export const findContent = (planVersionId: string): Promise<ContentSummary[]> =>
  apiFetch<ContentSummary[]>(`${CONTENT}?plan_version_id=${encodeURIComponent(planVersionId)}`);

export const getContent = (contentId: string): Promise<ContentItem> =>
  apiFetch<ContentItem>(id(contentId));

/** Generate content of one type from a frozen plan version; it stays pending until approved. */
export const generateContent = (
  planVersionId: string,
  type: ContentTypeSlug,
  level: Level = "class"
): Promise<ContentItem> =>
  apiFetch<ContentItem>(CONTENT, {
    method: "POST",
    body: JSON.stringify({ plan_version_id: planVersionId, type, level }),
  });

/** Revise it with the teacher's feedback; it goes back to pending review. */
export const reviseContent = (contentId: string, feedback: string): Promise<Revision> =>
  apiFetch<Revision>(`${id(contentId)}/revisions`, {
    method: "POST",
    body: JSON.stringify({ feedback }),
  });

export const listRevisions = (contentId: string): Promise<Revision[]> =>
  apiFetch<Revision[]>(`${id(contentId)}/revisions`);

/** Approve the version the teacher reviewed; a class test is then sent to its students. */
export const approveContent = (contentId: string, expectedVersion: number): Promise<ContentItem> =>
  apiFetch<ContentItem>(`${id(contentId)}/approvals`, {
    method: "POST",
    body: JSON.stringify({ expected_version: expectedVersion }),
  });

export const listApprovals = (contentId: string): Promise<Approval[]> =>
  apiFetch<Approval[]>(`${id(contentId)}/approvals`);
