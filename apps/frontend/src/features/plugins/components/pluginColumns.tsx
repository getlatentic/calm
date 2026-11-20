import type { ColumnDef } from "@tanstack/react-table";
import { useState } from "react";

import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";

import { useRemovePlugin, useUpdatePlugin } from "../hooks/usePlugins";
import { problemsOf } from "../lib/problems";
import type { PluginRevision } from "../types";
import { FolderPicker } from "./FolderPicker";

const SHIPS_WITH_APP = "Ships with the app: a deploy installs and updates it.";

/** The plugins table's columns: ``labels`` names each content type; a refused change reports through ``onProblems``. */
export function pluginColumns({
  labels,
  onProblems,
}: {
  labels: ReadonlyMap<string, string>;
  onProblems: (problems: string[]) => void;
}): ColumnDef<PluginRevision>[] {
  return [
    {
      id: "plugin",
      header: "Plugin",
      cell: ({ row, table }) => {
        const previous = table.getRowModel().rows[row.index - 1]?.original;
        return (
          <>
            {previous?.plugin !== row.original.plugin ? (
              <div className="font-medium text-foreground">{row.original.plugin}</div>
            ) : null}
            <div className="font-mono text-xs text-muted-foreground">
              {row.original.name} · v{row.original.version}
            </div>
          </>
        );
      },
    },
    {
      id: "type",
      header: "Content type",
      cell: ({ row: { original: plugin } }) => (
        <>
          <div className="text-foreground">{labels.get(plugin.type) ?? plugin.type}</div>
          {plugin.implements ? <div className="text-xs text-muted-foreground">Generator for this kind</div> : null}
          <div className="font-mono text-xs text-muted-foreground">{plugin.type}</div>
        </>
      ),
    },
    {
      id: "revision",
      header: "Revision",
      meta: { cellClassName: "text-muted-foreground" },
      cell: ({ row: { original: plugin } }) => (
        <>
          {plugin.revision} · spec {plugin.spec_revision}
          {plugin.installed_by ? <div className="text-xs">by {plugin.installed_by}</div> : null}
        </>
      ),
    },
    {
      id: "status",
      header: "Status",
      cell: ({ row: { original: plugin } }) => (
        <div className="flex flex-wrap gap-1.5">
          <Badge variant={plugin.status === "removed" ? "outline" : "success"}>
            {plugin.status === "removed" ? "Removed" : "Installed"}
          </Badge>
          {plugin.system ? (
            <Badge variant="default" title={SHIPS_WITH_APP}>
              System
            </Badge>
          ) : null}
        </div>
      ),
    },
    {
      id: "actions",
      meta: { className: "text-right" },
      cell: ({ row }) => <PluginActions plugin={row.original} onProblems={onProblems} />,
    },
  ];
}

/** Why a plugin cannot be changed, if it cannot. */
function frozenReason(plugin: PluginRevision): string | null {
  if (plugin.system) return SHIPS_WITH_APP;
  return plugin.status === "removed" ? "A removed plugin is not changed." : null;
}

/** Update a plugin from its folder, or remove it after a second click. */
function PluginActions({ plugin, onProblems }: { plugin: PluginRevision; onProblems: (problems: string[]) => void }) {
  const update = useUpdatePlugin(plugin.name);
  const remove = useRemovePlugin();
  const [confirming, setConfirming] = useState(false);
  const frozen = frozenReason(plugin);
  const reportErrors = { onError: (error: unknown) => onProblems(problemsOf(error)) };

  return (
    <div className="flex flex-wrap justify-end gap-2">
      <FolderPicker
        label="Update"
        disabled={frozen !== null}
        title={frozen ?? undefined}
        busy={update.isPending}
        onFiles={(files) => {
          onProblems([]);
          update.mutate(files, reportErrors);
        }}
        onProblem={(problem) => onProblems([problem])}
      />
      {confirming ? (
        <>
          <Button
            size="sm"
            variant="destructive"
            isLoading={remove.isPending}
            onClick={() => {
              onProblems([]);
              remove.mutate(plugin.name, { ...reportErrors, onSettled: () => setConfirming(false) });
            }}
          >
            Confirm removal
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setConfirming(false)}>
            Keep
          </Button>
        </>
      ) : (
        <Button
          size="sm"
          variant="outline"
          disabled={frozen !== null}
          title={frozen ?? "Stops new drafts of this kind."}
          onClick={() => setConfirming(true)}
        >
          Remove
        </Button>
      )}
    </div>
  );
}
