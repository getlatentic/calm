import { apiFetch } from "@/shared/api/client";

/** A material the app has, and whether it is on for the signed-in teacher. */
export type Material = {
  type: string;
  label: string;
  /** What it makes, in a few words. */
  description: string;
  /** Built in: always on. */
  core: boolean;
  enabled: boolean;
};

export type Preferences = {
  /** The core materials first. */
  materials: Material[];
};

export const getPreferences = (): Promise<Preferences> =>
  apiFetch<Preferences>("/content/preferences");

const put = (path: string, enabled: boolean): Promise<Preferences> =>
  apiFetch<Preferences>(`/content/preferences/${path}`, {
    method: "PUT",
    body: JSON.stringify({ enabled }),
  });

export const switchMaterial = (type: string, enabled: boolean) =>
  put(`materials/${encodeURIComponent(type)}`, enabled);
