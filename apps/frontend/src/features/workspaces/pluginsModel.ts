import type { WorkspacePlugin } from "./api";

export const pluginName = (plugin: WorkspacePlugin) => plugin.adds.join(", ") || plugin.folder;

/** What one plugin row says and does, given which plugin (if any) is being changed. */
export type PluginRowFacts = {
  actionAria: string;
  actionLabel: "Add" | "Remove";
  actionVariant: "ghost" | "outline";
  /** What clicking the action asks for: add a plugin that is not added, remove one that is. */
  addOnToggle: boolean;
  description: string;
  folder: string;
  isChanging: boolean;
  isLocked: boolean;
  name: string;
  statusLabel: "Added" | "Not added";
};

export function pluginRowFacts(plugin: WorkspacePlugin, changingFolder: null | string): PluginRowFacts {
  const name = pluginName(plugin);
  const actionLabel = plugin.added ? "Remove" : "Add";
  return {
    folder: plugin.folder,
    name,
    description: plugin.description,
    addOnToggle: !plugin.added,
    actionLabel,
    actionVariant: plugin.added ? "ghost" : "outline",
    actionAria: `${actionLabel} ${name}`,
    statusLabel: plugin.added ? "Added" : "Not added",
    isChanging: changingFolder === plugin.folder,
    isLocked: changingFolder !== null,
  };
}
