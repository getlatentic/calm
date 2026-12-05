import { apiFetch } from "@/shared/api/client";
import { type Page, PAGE_SIZE } from "@/shared/api/page";

import type { GeneratorRow, PluginFiles, PluginRevision } from "./types";

const PLUGINS = "/content/plugins";

/** One page of plugins at their latest revision, each content type's plugins together. */
export const listPlugins = (page: number) =>
  apiFetch<Page<PluginRevision>>(`${PLUGINS}?page=${page}&page_size=${PAGE_SIZE}`);

/** One page of every live content type's generators. */
export const listGenerators = (page: number) =>
  apiFetch<Page<GeneratorRow>>(`/content/generators?page=${page}&page_size=${PAGE_SIZE}`);

/** Installs every type and generator the folder makes: one revision for each. */
export const installPlugin = (files: PluginFiles): Promise<PluginRevision[]> =>
  apiFetch<PluginRevision[]>(PLUGINS, {
    method: "POST",
    body: JSON.stringify({ files }),
  });

/** Updates every artefact the folder holds; `name` is one of them. */
export const updatePlugin = (
  name: string,
  files: PluginFiles,
): Promise<PluginRevision[]> =>
  apiFetch<PluginRevision[]>(`${PLUGINS}/${encodeURIComponent(name)}`, {
    method: "PUT",
    body: JSON.stringify({ files }),
  });

/** Stops new drafts of the plugin's type; content already made stays readable. */
export const removePlugin = (name: string): Promise<PluginRevision> =>
  apiFetch<PluginRevision>(`${PLUGINS}/${encodeURIComponent(name)}`, {
    method: "DELETE",
  });
