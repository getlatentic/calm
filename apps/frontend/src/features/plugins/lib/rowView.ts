import type { GeneratorRow, PluginRevision } from "../types";

const LOCKED_GENERATOR = "One DSPy pipeline from the study is never made the default in place of another.";
export const SHIPS_WITH_APP = "Ships with the app: a deploy installs and updates it.";

const GENERATOR_STATUS_LABEL = { default: "Default", available: "Available", retired: "Retired" } as const;

/** What a generator's Status and Make-default cells show. */
export type GeneratorCells = {
  chooseDisabled: boolean;
  chooseTitle: string | undefined;
  isDefault: boolean;
  statusLabel: string;
  statusVariant: "outline" | "success";
};

export function generatorCells(generator: GeneratorRow, busy: boolean): GeneratorCells {
  const isDefault = generator.status === "default";
  return {
    statusLabel: GENERATOR_STATUS_LABEL[generator.status],
    statusVariant: isDefault ? "success" : "outline",
    isDefault,
    chooseDisabled: generator.locked || busy || generator.status === "retired",
    chooseTitle: generator.locked ? LOCKED_GENERATOR : undefined,
  };
}

/** The "Made with" line: engine, where the schema comes from, and the spec revision when there is one. */
export function madeWithLine(generator: GeneratorRow): string {
  return [
    generator.harness === "dspy-pipeline" ? "DSPy pipeline" : "Content engine",
    generator.schema_source === "code" ? "schema in code" : "schema from a spec",
    generator.spec_revision === null ? null : `spec ${generator.spec_revision}`,
  ]
    .filter(Boolean)
    .join(" · ");
}

/** The plugin name is written once for a run of rows from the same plugin folder. */
export function startsPluginGroup(previous: PluginRevision | undefined, plugin: PluginRevision): boolean {
  return previous?.plugin !== plugin.plugin;
}

export function pluginStatus(plugin: PluginRevision): { label: string; variant: "outline" | "success" } {
  return plugin.status === "removed"
    ? { label: "Removed", variant: "outline" }
    : { label: "Installed", variant: "success" };
}

/** Why a plugin cannot be changed, if it cannot. */
export function frozenReason(plugin: PluginRevision): null | string {
  if (plugin.system) {
    return SHIPS_WITH_APP;
  }
  return plugin.status === "removed" ? "A removed plugin is not changed." : null;
}
