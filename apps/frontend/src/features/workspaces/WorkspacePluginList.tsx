import { errorDetail } from "@/shared/api/errors";
import { Button } from "@/shared/components/ui/button";

import type { WorkspacePlugin } from "./api";
import { useWorkspacePlugins } from "./useWorkspaces";

const nameOf = (plugin: WorkspacePlugin) => plugin.adds.join(", ") || plugin.folder;

/** The library plugins of a workspace; its owner adds and removes them for every class in it. */
export function WorkspacePluginList({ workspaceId }: { workspaceId: string }) {
  const { plugins, isError, change } = useWorkspacePlugins(workspaceId);
  if (!plugins) {
    return isError ? (
      <p role="alert" className="text-sm text-destructive">
        The plugins did not load. Refresh to try again.
      </p>
    ) : null;
  }
  if (plugins.plugins.length === 0) return null;
  const busy = change.isPending ? change.variables.folder : null;

  return (
    <div className="flex flex-col gap-2">
      <ul className="flex flex-col divide-y rounded-lg border" aria-label="Workspace plugins">
        {plugins.plugins.map((plugin) => (
          <li key={plugin.folder} className="flex items-center justify-between gap-3 px-4 py-3">
            <div className="flex min-w-0 flex-col">
              <span className="truncate text-sm text-foreground">{nameOf(plugin)}</span>
              <span className="truncate text-sm text-muted-foreground">{plugin.description}</span>
            </div>
            {plugins.can_change ? (
              <Button
                size="sm"
                variant={plugin.added ? "ghost" : "outline"}
                isLoading={busy === plugin.folder}
                disabled={busy !== null}
                aria-label={`${plugin.added ? "Remove" : "Add"} ${nameOf(plugin)}`}
                onClick={() => change.mutate({ folder: plugin.folder, add: !plugin.added })}
              >
                {plugin.added ? "Remove" : "Add"}
              </Button>
            ) : (
              <span className="shrink-0 text-xs text-muted-foreground">{plugin.added ? "Added" : "Not added"}</span>
            )}
          </li>
        ))}
      </ul>
      {change.isError ? (
        <p role="alert" className="text-xs text-destructive">
          {errorDetail(change.error, "The plugin could not be changed.")}
        </p>
      ) : null}
    </div>
  );
}
