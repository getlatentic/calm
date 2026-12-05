import type { WorkspacePlugin } from "./api";

export const pluginName = (plugin: WorkspacePlugin) => plugin.adds.join(", ") || plugin.folder;

/** What one plugin row says and does, given which plugin (if any) is being changed. */
export type PluginRowFacts = {
  folder: string;
  name: string;
  description: string;
  /** What clicking the action asks for: add a plugin that is not added, remove one that is. */
  addOnToggle: boolean;
  actionLabel: "Remove" | "Add";
  actionVariant: "ghost" | "outline";
  actionAria: string;
  statusLabel: "Added" | "Not added";
  isChanging: boolean;
  isLocked: boolean;
};

export function pluginRowFacts(plugin: WorkspacePlugin, changingFolder: string | null): PluginRowFacts {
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
