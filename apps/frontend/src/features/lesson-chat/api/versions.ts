import { apiFetch } from "@/shared/api/client";

/** One version of a material: every change makes one, based on the version it started from. */
export type MaterialVersion = {
  /** The version it was made from; none for the first. */
  based_on: null | number;
  /** The chat that made it, when one did. */
  chat_id: null | string;
  created_at: null | string;
  created_by: null | string;
  /** The versions made beside it that it does not include. */
  left_out: number[];
  number: number;
  summary: null | string;
};

export type MaterialVersions = {
  /** The version learners see; none until one is approved. */
  approved: null | number;
  /** Oldest first. */
  versions: MaterialVersion[];
};

export const versionsKey = (contentId: string) => ["content", "versions", contentId] as const;

export const getVersions = (contentId: string): Promise<MaterialVersions> =>
  apiFetch<MaterialVersions>(`/content/${encodeURIComponent(contentId)}/versions`);
