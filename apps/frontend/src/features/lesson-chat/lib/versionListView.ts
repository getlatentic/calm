import type { MaterialVersions } from "../api/versions";
import { versionRows, type VersionRow } from "./versionRows";

/** What the version list shows: a wait, a failure to read, or the versions. */
export type VersionListView =
  | { kind: "loading" }
  | { kind: "failed" }
  | { kind: "rows"; rows: VersionRow[] };

export function versionListViewOf(isLoading: boolean, data: MaterialVersions | undefined): VersionListView {
  if (isLoading) return { kind: "loading" };
  if (!data) return { kind: "failed" };
  return { kind: "rows", rows: versionRows(data) };
}
