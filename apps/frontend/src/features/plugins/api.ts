import { apiFetch } from "@/shared/api/client";

import type { PluginFiles, PluginRevision } from "./types";

const PLUGINS = "/content/plugins";

export const listPlugins = (): Promise<PluginRevision[]> =>
  apiFetch<PluginRevision[]>(PLUGINS);

export const installPlugin = (files: PluginFiles): Promise<PluginRevision> =>
  apiFetch<PluginRevision>(PLUGINS, {
    method: "POST",
    body: JSON.stringify({ files }),
  });

export const updatePlugin = (
  name: string,
  files: PluginFiles,
): Promise<PluginRevision> =>
  apiFetch<PluginRevision>(`${PLUGINS}/${encodeURIComponent(name)}`, {
    method: "PUT",
    body: JSON.stringify({ files }),
  });

/** Stops new drafts of the plugin's type; content already made stays readable. */
export const removePlugin = (name: string): Promise<PluginRevision> =>
  apiFetch<PluginRevision>(`${PLUGINS}/${encodeURIComponent(name)}`, {
    method: "DELETE",
  });
