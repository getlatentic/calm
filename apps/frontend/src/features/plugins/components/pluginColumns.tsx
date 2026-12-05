import type { ColumnDef } from "@tanstack/react-table";

import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";

import type { PluginRevision } from "../types";

import { usePluginActions } from "../hooks/usePluginActions";
import { pluginStatus, SHIPS_WITH_APP, startsPluginGroup } from "../lib/rowView";
import { FolderPicker } from "./FolderPicker";

type Column = ColumnDef<PluginRevision>;

type OnProblems = (problems: string[]) => void;

const pluginColumn: Column = {
  id: "plugin",
  header: "Plugin",
  cell: ({ row, table }) => {
    const previous = table.getRowModel().rows[row.index - 1]?.original;
    const showsPluginName = startsPluginGroup(previous, row.original);
    return (
      <>
        {showsPluginName && <div className="font-medium text-foreground">{row.original.plugin}</div>}
        <div className="font-mono text-xs text-muted-foreground">
          {row.original.name} · v{row.original.version}
        </div>
      </>
    );
  },
};

const typeColumn = (labels: ReadonlyMap<string, string>): Column => ({
  id: "type",
  header: "Content type",
  cell: ({ row: { original: plugin } }) => {
    const typeLabel = labels.get(plugin.type) ?? plugin.type;
    return (
      <>
        <div className="text-foreground">{typeLabel}</div>
        {plugin.implements && <div className="text-xs text-muted-foreground">Generator for this kind</div>}
        <div className="font-mono text-xs text-muted-foreground">{plugin.type}</div>
      </>
    );
  },
});

const revisionColumn: Column = {
  id: "revision",
  header: "Revision",
  meta: { cellClassName: "text-muted-foreground" },
  cell: ({ row: { original: plugin } }) => (
    <>
      {plugin.revision} · spec {plugin.spec_revision}
      {plugin.installed_by && <div className="text-xs">by {plugin.installed_by}</div>}
    </>
  ),
};

const statusColumn: Column = {
  id: "status",
  header: "Status",
  cell: ({ row: { original: plugin } }) => {
    const status = pluginStatus(plugin);
    return (
      <div className="flex flex-wrap gap-1.5">
        <Badge variant={status.variant}>{status.label}</Badge>
        {plugin.system && (
          <Badge title={SHIPS_WITH_APP} variant="default">
            System
          </Badge>
        )}
      </div>
    );
  },
};

/** Update a plugin from its folder, or remove it after a second click. */
function PluginActions({ plugin, onProblems }: { onProblems: (problems: string[]) => void; plugin: PluginRevision; }) {
  const actions = usePluginActions(plugin, onProblems);

  return (
    <div className="flex flex-wrap justify-end gap-2">
      <FolderPicker
        busy={actions.isUpdating}
        frozenReason={actions.frozenTitle}
        label="Update"
        onPick={{ files: actions.updateFrom, problem: (problem) => onProblems([problem]) }}
      />
      {actions.isConfirming && (
        <>
          <Button isLoading={actions.isRemoving} size="sm" variant="destructive" onClick={actions.confirmRemoval}>
            Confirm removal
          </Button>
          <Button size="sm" variant="ghost" onClick={actions.keep}>
            Keep
          </Button>
        </>
      )}
      {actions.isRemovable && (
        <Button
          disabled={actions.isFrozen}
          size="sm"
          title={actions.removeTitle}
          variant="outline"
          onClick={actions.askToConfirm}
        >
          Remove
        </Button>
      )}
    </div>
  );
}

const actionsColumn = (onProblems: OnProblems): Column => ({
  id: "actions",
  meta: { className: "text-right" },
  cell: ({ row }) => <PluginActions plugin={row.original} onProblems={onProblems} />,
});

/** The plugins table's columns: ``labels`` names each content type; a refused change reports through ``onProblems``. */
export function pluginColumns({
  labels,
  onProblems,
}: {
  labels: ReadonlyMap<string, string>;
  onProblems: OnProblems;
}): Column[] {
  return [pluginColumn, typeColumn(labels), revisionColumn, statusColumn, actionsColumn(onProblems)];
}
