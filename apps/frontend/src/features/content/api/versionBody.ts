import { apiFetch } from "@/shared/api/client";

/** The body of one version, as the material's type reads it. */
export type VersionBody = { content: Record<string, unknown>; number: number; };

export const versionBodyKey = (contentId: string, number: number) =>
  ["content", "versions", contentId, "body", number] as const;

export const getVersionBody = (contentId: string, number: number): Promise<VersionBody> =>
  apiFetch<VersionBody>(`/content/${encodeURIComponent(contentId)}/versions/${number}`);
