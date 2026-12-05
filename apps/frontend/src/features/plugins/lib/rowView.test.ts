import { describe, expect, it } from "vitest";

import type { GeneratorRow, PluginRevision } from "../types";

import { frozenReason, generatorCells, madeWithLine, pluginStatus, SHIPS_WITH_APP, startsPluginGroup } from "./rowView";

const generator = (over: Partial<GeneratorRow>) =>
  ({
    status: "available",
    locked: false,
    harness: "dspy-pipeline",
    schema_source: "code",
    spec_revision: null,
    ...over,
  }) as GeneratorRow;
const plugin = (over: Partial<PluginRevision>) =>
  ({ plugin: "a", status: "installed", system: false, ...over }) as PluginRevision;

describe("generatorCells", () => {
  it("marks the default and disables nothing for it", () => {
    const cells = generatorCells(generator({ status: "default" }), false);
    expect(cells).toMatchObject({
      statusLabel: "Default",
      statusVariant: "success",
      isDefault: true,
      chooseDisabled: false,
    });
  });
  it("disables a retired, locked or busy generator", () => {
    expect(generatorCells(generator({ status: "retired" }), false).chooseDisabled).toBe(true);
    expect(generatorCells(generator({ locked: true }), false).chooseTitle).toMatch(/never made the default/);
    expect(generatorCells(generator({}), true).chooseDisabled).toBe(true);
  });
});

describe("madeWithLine", () => {
  it("joins what is known", () => {
    expect(madeWithLine(generator({}))).toBe("DSPy pipeline · schema in code");
    expect(madeWithLine(generator({ harness: "engine", schema_source: "spec", spec_revision: 3 }))).toBe(
      "Content engine · schema from a spec · spec 3",
    );
  });
});

describe("plugin rows", () => {
  it("starts a group when the folder changes", () => {
    expect(startsPluginGroup(undefined, plugin({}))).toBe(true);
    expect(startsPluginGroup(plugin({ plugin: "a" }), plugin({ plugin: "a" }))).toBe(false);
    expect(startsPluginGroup(plugin({ plugin: "a" }), plugin({ plugin: "b" }))).toBe(true);
  });
  it("names the status", () => {
    expect(pluginStatus(plugin({ status: "removed" }))).toEqual({ label: "Removed", variant: "outline" });
    expect(pluginStatus(plugin({}))).toEqual({ label: "Installed", variant: "success" });
  });
  it("explains why a plugin is frozen", () => {
    expect(frozenReason(plugin({ system: true }))).toBe(SHIPS_WITH_APP);
    expect(frozenReason(plugin({ status: "removed" }))).toBe("A removed plugin is not changed.");
    expect(frozenReason(plugin({}))).toBeNull();
  });
});
