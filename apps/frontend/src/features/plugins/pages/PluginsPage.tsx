import { type ComponentType, useState } from "react";

import { useContentTypes, useSetDefaultGenerator } from "@/features/content/hooks/useContent";
import { PAGE_SIZE } from "@/shared/api/page";
import { DataTable } from "@/shared/components/data-table/DataTable";
import { DataTablePager } from "@/shared/components/data-table/DataTablePager";
import { ListPage } from "@/shared/components/data-table/ListPage";
import { tableView } from "@/shared/components/data-table/tableView";
import { PageHeader } from "@/shared/components/layouts/PageHeader";
import { TabBar } from "@/shared/components/ui/TabBar";

import type { GeneratorRow, PluginFiles } from "../types";

import { FolderPicker } from "../components/FolderPicker";
import { generatorColumns } from "../components/generatorColumns";
import { pluginColumns } from "../components/pluginColumns";
import { Problems } from "../components/Problems";
import { useGeneratorPage, useInstallPlugin, usePluginPage } from "../hooks/usePlugins";
import { problemsOf } from "../lib/problems";

const TABS = [
  { href: "/research/plugins", label: "Plugins", tab: "plugins" },
  { href: "/research/plugins/generators", label: "Generators", tab: "generators" },
] as const;

type Tab = (typeof TABS)[number]["tab"];

const LEDE: Record<Tab, string> = {
  plugins: "Each plugin adds a kind of content, or a generator for one. Add one by choosing its folder.",
  generators: "New content is made with its type's default generator; content already made keeps its own.",
};

type TableProps = { onProblems: (problems: string[]) => void };

function PluginsTable({ onProblems }: { onProblems: (problems: string[]) => void }) {
  const { query, page, setPage } = usePluginPage();
  const types = useContentTypes();
  const labels = new Map(types.data?.map((type) => [type.type, type.label]));
  const view = tableView(
    { isLoading: query.isLoading, isError: query.isError, rows: query.data?.items },
    { empty: "No plugin is installed.", error: "The plugins did not load. Refresh to try again." },
  );
  const total = query.data?.total ?? 0;
  return (
    <>
      <DataTable
        columns={pluginColumns({ labels, onProblems })}
        getRowId={(plugin) => plugin.name}
        label="Plugins"
        view={view}
      />
      <DataTablePager page={page} pageSize={PAGE_SIZE} total={total} onPage={setPage} />
    </>
  );
}

function GeneratorsTable({ onProblems }: { onProblems: (problems: string[]) => void }) {
  const { query, page, setPage } = useGeneratorPage();
  const choose = useSetDefaultGenerator();
  const view = tableView(
    { isLoading: query.isLoading, isError: query.isError, rows: query.data?.items },
    { empty: "No content type has a generator.", error: "The generators did not load. Refresh to try again." },
  );
  const makeDefault = (generator: GeneratorRow) => {
    onProblems([]);
    choose.mutate(
      { type: generator.type, level: generator.level, generator: generator.ref },
      { onError: (error) => onProblems(problemsOf(error)) },
    );
  };
  const total = query.data?.total ?? 0;
  return (
    <>
      <DataTable
        columns={generatorColumns({ onChoose: makeDefault, busy: choose.isPending })}
        getRowId={(generator) => `${generator.type}:${generator.level}:${generator.ref}`}
        label="Generators"
        view={view}
      />
      <DataTablePager page={page} pageSize={PAGE_SIZE} total={total} onPage={setPage} />
    </>
  );
}

const TABLE_BY_TAB: Record<Tab, ComponentType<TableProps>> = {
  plugins: PluginsTable,
  generators: GeneratorsTable,
};

/** Researcher: the plugins that add kinds of content, and the generators each kind can use. */
export function PluginsPage({ tab }: { tab: Tab }) {
  const install = useInstallPlugin();
  const [problems, setProblems] = useState<string[]>([]);
  const Table = TABLE_BY_TAB[tab];
  const tabs = TABS.map((item) => ({ ...item, active: item.tab === tab }));
  const installFrom = (files: PluginFiles) => {
    setProblems([]);
    install.mutate(files, { onError: (error) => setProblems(problemsOf(error)) });
  };

  return (
    <ListPage
      header={
        <div className="flex shrink-0 flex-col gap-4">
          <PageHeader
            action={
              <FolderPicker
                busy={install.isPending}
                label="Add a plugin"
                variant="default"
                onPick={{ files: installFrom, problem: (problem) => setProblems([problem]) }}
              />
            }
            lede={LEDE[tab]}
            title="Plugins"
          />
          <Problems lines={problems} title="Nothing was changed." onClose={() => setProblems([])} />
          <TabBar label="Plugins" tabs={tabs} />
        </div>
      }
    >
      <Table onProblems={setProblems} />
    </ListPage>
  );
}
