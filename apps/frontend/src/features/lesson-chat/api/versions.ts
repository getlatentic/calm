import { apiFetch } from "@/shared/api/client";

/** One version of a material: every change makes one, based on the version it started from. */
export type MaterialVersion = {
  number: number;
  /** The version it was made from; none for the first. */
  based_on: number | null;
  created_at: string | null;
  created_by: string | null;
  /** The chat that made it, when one did. */
  chat_id: string | null;
  summary: string | null;
  /** The versions made beside it that it does not include. */
  left_out: number[];
};

export type MaterialVersions = {
  /** The version learners see; none until one is approved. */
  approved: number | null;
  /** Oldest first. */
  versions: MaterialVersion[];
};

export const versionsKey = (contentId: string) => ["content", "versions", contentId] as const;

export const getVersions = (contentId: string): Promise<MaterialVersions> =>
  apiFetch<MaterialVersions>(`/content/${encodeURIComponent(contentId)}/versions`);
