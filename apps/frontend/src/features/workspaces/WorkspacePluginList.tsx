import type { ComponentProps, ReactElement } from "react";

import { errorDetail } from "@/shared/api/errors";
import { Button } from "@/shared/components/ui/button";
import { ErrorMessage } from "@/shared/components/ui/ErrorMessage";
import { assertNever } from "@/shared/lib/assertNever";

import type { WorkspacePlugins } from "./api";
import { pluginRowFacts, type PluginRowFacts } from "./pluginsModel";
import { useWorkspacePlugins } from "./useWorkspaces";
import { resolvePluginsView } from "./workspaceViews";
import { BoxedList, ItemDetail, ItemName, ListRow, RowText, Stack, StatusLabel } from "./WorkspaceParts";

type Change = ReturnType<typeof useWorkspacePlugins>["change"];

/** The owner's add or remove button, or a plain status for everyone else. */
function PluginAction({ row, canChange, onToggle }: { row: PluginRowFacts; canChange: boolean; onToggle: () => void }) {
  if (!canChange) return <StatusLabel>{row.statusLabel}</StatusLabel>;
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

function PluginRows({ list, change }: { list: WorkspacePlugins; change: Change }) {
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
                row={row}
                canChange={list.can_change}
                onToggle={() => change.mutate({ folder: row.folder, add: row.addOnToggle })}
              />
            </ListRow>
          );
        })}
      </BoxedList>
      {change.isError && (
        <ErrorMessage size="xs" alert>
          {errorDetail(change.error, "The plugin could not be changed.")}
        </ErrorMessage>
      )}
    </Stack>
  );
}

/** The library plugins of a workspace; its owner adds and removes them for every class in it. */
export function WorkspacePluginList({ workspaceId }: { workspaceId: string }): ReactElement | null {
  const { plugins, isError, change } = useWorkspacePlugins(workspaceId);
  const view = resolvePluginsView({ isError, plugins });
  switch (view.kind) {
    case "failed":
      return <ErrorMessage alert>The plugins did not load. Refresh to try again.</ErrorMessage>;
    case "loading":
    case "empty":
      return null;
    case "plugins":
      return <PluginRows list={view.list} change={change} />;
    default:
      return assertNever(view);
  }
}
