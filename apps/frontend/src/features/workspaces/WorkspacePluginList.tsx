import type { ComponentProps, ReactElement } from "react";

import { errorDetail } from "@/shared/api/errors";
import { Button } from "@/shared/components/ui/button";
import { ErrorMessage } from "@/shared/components/ui/ErrorMessage";
import { assertNever } from "@/shared/lib/assertNever";

import type { WorkspacePlugins } from "./api";

import { pluginRowFacts, type PluginRowFacts } from "./pluginsModel";
import { useWorkspacePlugins } from "./useWorkspaces";
import { BoxedList, ItemDetail, ItemName, ListRow, RowText, Stack, StatusLabel } from "./WorkspaceParts";
import { resolvePluginsView } from "./workspaceViews";

type Change = ReturnType<typeof useWorkspacePlugins>["change"];

/** The owner's add or remove button, or a plain status for everyone else. */
function PluginAction({ row, canChange, onToggle }: { canChange: boolean; onToggle: () => void; row: PluginRowFacts }) {
  if (!canChange) {
    return <StatusLabel>{row.statusLabel}</StatusLabel>;
  }
  const action = {
    size: "sm",
    variant: row.actionVariant,
    isLoading: row.isChanging,
    disabled: row.isLocked,
    "aria-label": row.actionAria,
    onClick: onToggle,
  } satisfies ComponentProps<typeof Button>;
  return <Button {...action}>{row.actionLabel}</Button>;
}

function PluginRows({ list, change }: { change: Change; list: WorkspacePlugins }) {
  const changingFolder = change.isPending ? change.variables.folder : null;

  return (
    <Stack gap={2}>
      <BoxedList label="Workspace plugins">
        {list.plugins.map((plugin) => {
          const row = pluginRowFacts(plugin, changingFolder);
          return (
            <ListRow key={row.folder}>
              <RowText>
                <ItemName>{row.name}</ItemName>
                <ItemDetail>{row.description}</ItemDetail>
              </RowText>
              <PluginAction
                canChange={list.can_change}
                row={row}
                onToggle={() => change.mutate({ folder: row.folder, add: row.addOnToggle })}
              />
            </ListRow>
          );
        })}
      </BoxedList>
      {change.isError && (
        <ErrorMessage alert size="xs">
          {errorDetail(change.error, "The plugin could not be changed.")}
        </ErrorMessage>
      )}
    </Stack>
  );
}

/** The library plugins of a workspace; its owner adds and removes them for every class in it. */
export function WorkspacePluginList({ workspaceId }: { workspaceId: string }): null | ReactElement {
  const { plugins, isError, change } = useWorkspacePlugins(workspaceId);
  const view = resolvePluginsView({ isError, plugins });
  switch (view.kind) {
    case "empty":
    case "loading":
      return null;
    case "failed":
      return <ErrorMessage alert>The plugins did not load. Refresh to try again.</ErrorMessage>;
    case "plugins":
      return <PluginRows change={change} list={view.list} />;
    default:
      return assertNever(view);
  }
}
