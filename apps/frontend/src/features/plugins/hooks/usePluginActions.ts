import { useState } from "react";

import type { PluginFiles, PluginRevision } from "../types";

import { problemsOf } from "../lib/problems";
import { frozenReason } from "../lib/rowView";
import { useRemovePlugin, useUpdatePlugin } from "./usePlugins";

/** One plugin row's update and two-click removal; a refused change reports through ``onProblems``. */
export function usePluginActions(plugin: PluginRevision, onProblems: (problems: string[]) => void) {
  const update = useUpdatePlugin(plugin.name);
  const remove = useRemovePlugin();
  const [confirming, setConfirming] = useState(false);
  const frozen = frozenReason(plugin);
  const reportErrors = { onError: (error: unknown) => onProblems(problemsOf(error)) };
  const updateFrom = (files: PluginFiles) => {
    onProblems([]);
    update.mutate(files, reportErrors);
  };
  const confirmRemoval = () => {
    onProblems([]);
    remove.mutate(plugin.name, { ...reportErrors, onSettled: () => setConfirming(false) });
  };

  return {
    isFrozen: frozen !== null,
    frozenTitle: frozen ?? undefined,
    removeTitle: frozen ?? "Stops new drafts of this kind.",
    isConfirming: confirming,
    isRemovable: !confirming,
    isUpdating: update.isPending,
    isRemoving: remove.isPending,
    updateFrom,
    confirmRemoval,
    askToConfirm: () => setConfirming(true),
    keep: () => setConfirming(false),
  };
}
