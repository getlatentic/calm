import type { GeneratorInfo } from "@/features/content/types";

/** One plugin at its latest revision, as the API lists it. */
export type PluginRevision = {
  /** It adds a generator to `type` instead of adding the type. */
  implements: boolean;
  installed_by: null | string;
  /** What it makes: a type, or a generator for one. */
  name: string;
  /** The plugin folder it belongs to, which may make more than one thing. */
  plugin: string;
  revision: number;
  spec_revision: number;
  status: "installed" | "removed";
  /** Ships with the app: only a deploy changes it. */
  system: boolean;
  /** The slug of the content type the plugin adds. */
  type: string;
  version: string;
};

/** One generator of one content type, as the Generators list shows it. */
export type GeneratorRow = GeneratorInfo & {
  /** A native pipeline while another native pipeline is the default: it cannot take over. */
  locked: boolean;
  type: string;
  type_label: string;
};

/** A plugin folder as the API takes it: each path inside the folder, and its text. */
export type PluginFiles = Record<string, string>;
