import { useMutation, useQueryClient } from "@tanstack/react-query";

import { usePagedQuery } from "@/shared/api/usePagedQuery";

import type { PluginFiles } from "../types";

import { installPlugin, listGenerators, listPlugins, removePlugin, updatePlugin } from "../api";

const PLUGINS = ["plugins"] as const;
/** The Generators list; a plugin change or a new default changes it. */
export const GENERATORS = ["generators"] as const;

/** The plugins, a page at a time. */
export const usePluginPage = () => usePagedQuery({ queryKey: PLUGINS, filters: [], fetchPage: listPlugins });

/** Every live content type's generators, a page at a time. */
export const useGeneratorPage = () => usePagedQuery({ queryKey: GENERATORS, filters: [], fetchPage: listGenerators });

/** A change to a plugin changes the content types the app offers, so both lists are read again. */
function useAfterChange() {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: PLUGINS });
    void queryClient.invalidateQueries({ queryKey: GENERATORS });
    void queryClient.invalidateQueries({ queryKey: ["contentTypes"] });
  };
}

export function useInstallPlugin() {
  const afterChange = useAfterChange();
  return useMutation({
    mutationFn: (files: PluginFiles) => installPlugin(files),
    onSuccess: afterChange,
  });
}

export function useUpdatePlugin(name: string) {
  const afterChange = useAfterChange();
  return useMutation({
    mutationFn: (files: PluginFiles) => updatePlugin(name, files),
    onSuccess: afterChange,
  });
}

export function useRemovePlugin() {
  const afterChange = useAfterChange();
  return useMutation({
    mutationFn: (name: string) => removePlugin(name),
    onSuccess: afterChange,
  });
}
