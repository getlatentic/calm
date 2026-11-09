import { apiFetch } from "@/shared/api/client";

/** An optional material, on or off for the signed-in teacher. */
export type OptionalMaterial = {
  type: string;
  label: string;
  enabled: boolean;
};

export type Preferences = {
  materials: OptionalMaterial[];
  /** Whether this teacher's requests play back a recorded run instead of calling a model. */
  replay_runs: boolean;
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

export const switchReplay = (enabled: boolean) => put("replay", enabled);

/** A plugin on hand to add. */
export type LibraryPlugin = {
  folder: string;
  description: string;
  version: string;
  /** The materials it adds, by label. */
  adds: string[];
  installed: boolean;
};

export const getLibrary = (): Promise<LibraryPlugin[]> =>
  apiFetch<LibraryPlugin[]>("/content/plugins/library");

export const addFromLibrary = (folder: string): Promise<unknown> =>
  apiFetch<unknown>(`/content/plugins/library/${encodeURIComponent(folder)}`, {
    method: "POST",
  });
